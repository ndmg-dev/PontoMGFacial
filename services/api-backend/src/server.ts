import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import axios from 'axios';
import nodemailer from 'nodemailer';
import cron from 'node-cron';

// 1. Configuração de Fuso Horário e Inicialização
process.env.TZ = "America/Sao_Paulo";
const prisma = new PrismaClient();
const app = express();

// 2. CORAÇÃO DO SISTEMA: LIBERAÇÃO DE CORS (NÃO MOVER DAQUI)
app.use(cors());
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-tenant-id');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.use((req: any, res, next) => {
  const tenantId = req.headers['x-tenant-id'];
  if (tenantId) {
    req.companyId = String(tenantId);
  }
  next();
});


app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// 3. CARREGAMENTO DINÂMICO DA IA (EVITA CRASH NO BOOT)
let faceEngine: any = null;
let engineError: string = "";

const initFaceEngine = async () => {
  try {
    // Tenta importar o motor. Em ambientes TS/TSX, o import pode variar.
    const m = await import('./face-engine.js').catch(() => import('./face-engine'));
    faceEngine = m;
    console.log("🧬 Motor de Biometria vinculado ao servidor.");
  } catch (err: any) {
    engineError = err.message;
    console.error("⚠️ CRITICAL: Falha ao importar motor de biometria:", err.message);
  }
};
initFaceEngine();

async function createAuditLog(companyId: string, action: string, entity: string, actor: string, details?: any) {
  try {
    await prisma.auditLog.create({
      data: {
        companyId,
        action,
        entity,
        actor,
        details: details ? JSON.stringify(details) : null
      }
    });
  } catch (err) {
    console.error("Erro ao criar log de auditoria:", err);
  }
}

// ==========================================
// SERVIÇOS DE NOTIFICAÇÃO (V8.0)
// ==========================================

async function sendWhatsApp(companyId: string, to: string, message: string) {
  try {
    const settings = await prisma.setting.findMany({ where: { companyId } });
    const url = settings.find(s => s.key === 'WHATSAPP_URL')?.value;
    const token = settings.find(s => s.key === 'WHATSAPP_TOKEN')?.value;
    const instance = settings.find(s => s.key === 'WHATSAPP_INSTANCE')?.value;

    if (!url || !token || !instance) {
      console.warn(`⚠️ WhatsApp não configurado para empresa ${companyId}.`);
      return;
    }

    let cleanNumber = to.replace(/\D/g, "");
    
    // Se o número tem 10 ou 11 dígitos e não começa com 55, adiciona o 55 automaticamente
    if ((cleanNumber.length === 10 || cleanNumber.length === 11) && !cleanNumber.startsWith("55")) {
      cleanNumber = "55" + cleanNumber;
    }
    
    await axios.post(`${url}/message/sendText/${instance}`, {
      number: cleanNumber,
      text: message
    }, {
      headers: { 'apikey': token }
    });
    console.log(`✅ WhatsApp enviado para ${cleanNumber}`);
  } catch (err: any) {
    console.error("❌ Erro ao enviar WhatsApp:", err.response?.data || err.message);
  }
}

async function sendEmail(companyId: string, to: string, subject: string, html: string) {
  try {
    const settings = await prisma.setting.findMany({ where: { companyId } });
    
    // Prioridade 1: EmailJS (API)
    const ejsService = settings.find(s => s.key === 'EMAILJS_SERVICE_ID')?.value;
    const ejsTemplate = settings.find(s => s.key === 'EMAILJS_TEMPLATE_ID')?.value;
    const ejsPublic = settings.find(s => s.key === 'EMAILJS_PUBLIC_KEY')?.value;
    const ejsPrivate = settings.find(s => s.key === 'EMAILJS_PRIVATE_KEY')?.value;

    if (ejsService && ejsTemplate && ejsPublic) {
      await axios.post('https://api.emailjs.com/api/v1.0/email/send', {
        service_id: ejsService,
        template_id: ejsTemplate,
        user_id: ejsPublic,
        accessToken: ejsPrivate, 
        template_params: {
          to_email: to,
          subject: subject,
          message_html: html
        }
      });
      console.log(`✅ E-mail enviado via EmailJS para ${to}`);
      return;
    }

    // Prioridade 2: SMTP (Nodemailer)
    const host = settings.find(s => s.key === 'SMTP_HOST')?.value;
    const port = settings.find(s => s.key === 'SMTP_PORT')?.value;
    const user = settings.find(s => s.key === 'SMTP_USER')?.value;
    const pass = settings.find(s => s.key === 'SMTP_PASS')?.value;
    const from = settings.find(s => s.key === 'SMTP_FROM')?.value;

    if (!host || !user || !pass) {
      console.warn(`⚠️ E-mail não configurado para empresa ${companyId}.`);
      return;
    }

    const transporter = nodemailer.createTransport({
      host,
      port: parseInt(port || "587"),
      secure: port === "465",
      auth: { user, pass }
    });

    await transporter.sendMail({
      from: from || user,
      to,
      subject,
      html
    });
    console.log(`✅ E-mail enviado via SMTP para ${to}`);
  } catch (err: any) {
    console.error("❌ Erro ao enviar E-mail:", err.response?.data || err.message);
  }
}


async function sendPunchVoucher(companyId: string, employee: any, log: any) {
  const dateStr = new Date(log.timestamp).toLocaleDateString('pt-BR');
  const timeStr = new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  // 1. Enviar WhatsApp
  const wsMessage = `Olá *${employee.name}*!\n\nSeu registro de *${log.recordType}* foi realizado com sucesso.\n\n📅 Data: ${dateStr}\n⏰ Hora: ${timeStr}\n\n_Este é um comprovante digital gerado pelo sistema Ponto MG._`;
  if (employee.phone) {
    sendWhatsApp(companyId, employee.phone, wsMessage);
  }

  // 2. Enviar E-mail
  const emailHtml = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; overflow: hidden;">
      <div style="background: #03DAC6; padding: 30px; text-align: center;">
        <h1 style="color: #000; margin: 0; font-size: 24px;">Comprovante de Ponto</h1>
      </div>
      <div style="padding: 30px; color: #333;">
        <p>Olá, <strong>${employee.name}</strong>.</p>
        <p>Confirmamos o registro do seu ponto com os seguintes detalhes:</p>
        <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Tipo:</strong> ${log.recordType}</p>
          <p style="margin: 5px 0;"><strong>Data:</strong> ${dateStr}</p>
          <p style="margin: 5px 0;"><strong>Horário:</strong> ${timeStr}</p>
        </div>
        <p style="font-size: 12px; color: #999;">ID do Registro: ${log.id}</p>
      </div>
      <div style="background: #f1f1f1; padding: 20px; text-align: center; font-size: 11px; color: #666;">
        © 2026 LookIn - Sistema de Gestão de Ponto Digital
      </div>
    </div>
  `;
  if (employee.email) {
    sendEmail(companyId, employee.email, `Comprovante de Ponto - ${log.recordType}`, emailHtml);
  }
}


// UTILITÁRIOS DE DATA E FERIADOS
// ==========================================

function getEaster(year: number) {
  const f = Math.floor,
        G = year % 19,
        C = f(year / 100),
        H = (C - f(C / 4) - f((8 * C + 13) / 25) + 19 * G + 15) % 30,
        I = H - f(H / 28) * (1 - f(H / 28) * f(29 / (H + 1)) * f((21 - G) / 11)),
        J = (year + f(year / 4) + I + 2 - C + f(C / 4)) % 7,
        L = I - J,
        month = 3 + f((L + 40) / 44),
        day = L + 28 - 31 * f(month / 4);
  return new Date(year, month - 1, day);
}

async function getHolidaysForYear(companyId: string, year: number) {
  const easter = getEaster(year);
  const movel = (days: number) => {
    const d = new Date(easter);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const national = [
    `${year}-01-01`, // Confraternização Universal
    movel(-47),      // Carnaval
    movel(-2),       // Sexta-feira Santa
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalho
    movel(60),       // Corpus Christi
    `${year}-09-07`, // Independência
    `${year}-10-12`, // Nsa. Sra. Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-11-20`, // Consciência Negra
    `${year}-12-25`, // Natal
  ];

  const dbHolidays = await prisma.holiday.findMany({
    where: { companyId, date: { startsWith: String(year) } }
  });


  return [...new Set([...national, ...dbHolidays.map(h => h.date)])];
}

async function getDeadlineDate(companyId: string, month: number, year: number) {
  if (typeof companyId !== 'string') {
    console.error(`❌ getDeadlineDate received invalid companyId: ${companyId} (${typeof companyId})`);
    // Fallback para evitar crash
    return new Date(year, month + 1, 0); 
  }
  
  // 1. Busca a tolerância nas configurações da empresa (padrão 0)
  const setting = await prisma.setting.findUnique({ 
    where: { companyId_key: { companyId, key: 'DEADLINE_TOLERANCE' } } 
  });
  const tolerance = setting ? parseInt(setting.value) : 0;
  
  const holidays = await getHolidaysForYear(companyId, year); 

  
  // O prazo inicial é o último dia do mês alvo
  const baseDate = new Date(year, month + 1, 0);
  
  // Se a tolerância for 0, retorna o último dia útil do mês corrente
  if (tolerance === 0) {
    let date = new Date(baseDate);
    while (true) {
      const dayOfWeek = date.getDay();
      const dateStr = date.toISOString().split('T')[0];
      if (dayOfWeek !== 0 && dayOfWeek !== 6 && !holidays.includes(dateStr)) return date;
      date.setDate(date.getDate() - 1);
    }
  }

  // Se houver tolerância, o prazo é o X-ésimo dia útil do PRÓXIMO mês
  let targetMonth = month + 1;
  let targetYear = year;
  if (targetMonth > 11) {
    targetMonth = 0;
    targetYear++;
  }
  
  const nextMonthHolidays = await getHolidaysForYear(companyId, targetYear);

  let date = new Date(targetYear, targetMonth, 1);
  let count = 0;
  
  while (count < tolerance) {
    const dayOfWeek = date.getDay();
    const dateStr = date.toISOString().split('T')[0];
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isHoliday = nextMonthHolidays.includes(dateStr);
    
    if (!isWeekend && !isHoliday) {
      count++;
    }
    if (count < tolerance) {
      date.setDate(date.getDate() + 1);
    }
  }
  return date;
}


// ==========================================
// CONFIGURAÇÕES GLOBAIS E MIDDLEWARES
// ==========================================

// Middleware para LOGAR TODAS AS REQUISIÇÕES (ajuda a debugar)
app.use((req, res, next) => {
  console.log(`📡 [${req.method}] ${req.url} - Tenant: ${req.headers['x-tenant-id'] || 'N/A'}`);
  next();
});

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || 'SEU_CLIENT_ID_AQUI');
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-muda-me';

// RESOLUÇÃO DE EMPRESA (TENANT)
export const authMiddleware = async (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  const tenantHeader = req.headers['x-tenant-id'];

  // Prioridade 1: Header direto (Kiosk)
  if (tenantHeader) {
    req.companyId = String(tenantHeader);
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    if (req.companyId) return next(); // Permite se já tem tenant via header
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    
    // Prioridade 2: Token (Admin)
    if (decoded.companyId) {
      req.companyId = String(decoded.companyId);
    } else if (decoded.email) {
      const emp = await prisma.employee.findUnique({ where: { email: decoded.email } });
      if (emp) req.companyId = emp.companyId;
    }

    console.log(`🔐 Identificado: User ${decoded.email}, Empresa: ${req.companyId}`);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sessão inválida' });
  }
};


app.post('/api/auth/google', async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    return res.status(400).json({ error: 'Nenhuma credencial fornecida' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID || 'SEU_CLIENT_ID_AQUI',
    });
    const payload = ticket.getPayload();
    if (!payload) return res.status(401).json({ error: 'Payload vazio' });

    const email = payload.email || '';
    const name = payload.name || 'Usuário Google';
    const hd = payload.hd; // Hosted Domain


    // Validação 1: Opcionalmente checar o Domínio
    // if (hd !== ALLOWED_DOMAIN) {
    //   return res.status(403).json({ error: 'Acesso negado para este domínio' });
    // }

    // Validação 2: Verificar no banco de dados se o e-mail pertence a um GESTOR
    const employee = await prisma.employee.findUnique({
      where: { email: email }
    });

    if (!employee || employee.role !== 'GESTOR') {
      return res.status(403).json({ error: 'Acesso negado: e-mail não autorizado ou sem privilégios de gestor' });
    }

    // Gerar JWT Local incluindo o vínculo com a empresa
    const token = jwt.sign(
      { 
        id: employee.id, 
        email: employee.email, 
        name: payload.name || employee.name, 
        role: employee.role, 
        companyId: employee.companyId,
        picture: payload.picture 
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({ 
      token, 
      user: { 
        name: payload.name || employee.name, 
        email: employee.email, 
        role: employee.role, 
        companyId: employee.companyId,
        picture: payload.picture 
      } 
    });

  } catch (error) {
    console.error("Erro na autenticação do Google:", error);
    res.status(401).json({ error: 'Falha na autenticação com o Google' });
  }
});

// ==========================================
// ROTA DE DIAGNÓSTICO
// ==========================================
app.get('/api/debug', async (req, res) => {
  try {
    const count = await prisma.employee.count();
    res.json({
      status: "Conectado com Sucesso",
      banco: "Supabase (PostgreSQL)",
      total_funcionarios: count
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stats', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "[STATS] Empresa não identificada. Verifique x-tenant-id ou Token." });


  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [equipe, batidas, presentesSnapshot] = await Promise.all([
      prisma.employee.count({ where: { companyId } }),
      prisma.timeLog.count({ where: { companyId, timestamp: { gte: startOfDay } } }),
      prisma.timeLog.findMany({
        where: { companyId, timestamp: { gte: startOfDay } },
        distinct: ['employeeId'],
      })
    ]);

    res.json({
      equipe,
      batidas,
      presentes: presentesSnapshot.length
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


app.get('/api/logs', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "[LOGS] Empresa não identificada." });


  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const logs = await prisma.timeLog.findMany({
      where: { companyId, timestamp: { gte: startOfDay } },
      orderBy: { timestamp: 'desc' },
      take: 10
    });

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


// GESTÃO MANUAL DE PONTO
app.post('/api/timeLogs', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  const { employeeId, timestamp, recordType, reason, actorName } = req.body;
  try {
    const employee = await prisma.employee.findFirst({ 
      where: { id: employeeId, companyId } 
    });
    if (!employee) return res.status(404).json({ error: "Funcionário não encontrado nesta empresa." });

    const log = await prisma.timeLog.create({
      data: {
        companyId,
        employeeId,
        employeeName: employee.name,
        timestamp: new Date(timestamp),
        recordType,
        reason: reason || "Ajuste Manual"
      }
    });

    res.status(201).json(log);
    await createAuditLog(companyId, 'CRIOU_PONTO_MANUAL', 'TimeLog', actorName || 'Gestor', { 
      id: log.id, 
      employeeName: employee.name, 
      timestamp, 
      recordType 
    });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao criar ponto manual.", details: err.message });
  }
});


app.patch('/api/timeLogs/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { timestamp, recordType, reason, actorName } = req.body;
  try {
    const oldLog = await prisma.timeLog.findFirst({ 
      where: { id: req.params.id, companyId } 
    });
    if (!oldLog) return res.status(404).json({ error: "Registro não encontrado." });

    const log = await prisma.timeLog.update({
      where: { id: req.params.id },
      data: {
        timestamp: timestamp ? new Date(timestamp) : undefined,
        recordType: recordType || undefined,
        reason: reason || undefined
      }
    });

    res.json(log);
    await createAuditLog(companyId, 'EDITOU_PONTO_MANUAL', 'TimeLog', actorName || 'Gestor', { 
      id: log.id, 
      old: { timestamp: oldLog?.timestamp, type: oldLog?.recordType },
      new: { timestamp, type: recordType }
    });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao editar ponto manual.", details: err.message });
  }
});


app.delete('/api/timeLogs/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { actorName } = req.query;
  
  try {
    // Busca antes para ter os dados para o log e garantir que pertence à empresa
    const logToDelete = await prisma.timeLog.findFirst({
      where: { id: req.params.id, companyId }
    });

    if (!logToDelete) {
      return res.status(404).json({ error: "Registro não encontrado ou sem permissão." });
    }

    await prisma.timeLog.delete({
      where: { id: req.params.id }
    });

    res.json({ success: true });

    await createAuditLog(companyId, 'EXCLUIU_PONTO_MANUAL', 'TimeLog', (actorName as string) || 'Gestor', { 
      id: logToDelete.id, 
      employeeName: logToDelete.employeeName, 
      timestamp: logToDelete.timestamp 
    });
  } catch (err: any) {
    console.error("ERRO DELETE /api/timeLogs/:id:", err);
    res.status(500).json({ error: "Erro ao excluir ponto manual.", details: err.message });
  }
});


// ==========================================
// ROTAS DE EQUIPE
// ==========================================

app.get('/api/employees', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "[EMPLOYEES] Empresa não identificada." });


  try {
    const result = await prisma.employee.findMany({ 
      where: { companyId },
      include: { schedules: true },
      orderBy: { name: 'asc' } 
    });

    const mapped = result.map(e => ({
      id: e.id,
      name: e.name,
      email: e.email,
      position: e.position,
      role: e.role,
      workload: e.workload ?? 8.0,
      startTime: e.startTime ?? "08:00",
      lunchDuration: e.lunchDuration ?? 60,
      phone: e.phone || "",
      schedules: (e as any).schedules || [],
      isExternal: e.isExternal,
      createdAt: e.createdAt,
      faceDescriptor: !!e.faceDescriptor
    }));

    res.json(mapped);
  } catch (e: any) {
    console.error("ERRO GET /employees:", e);
    res.status(500).json({ error: "Erro ao buscar funcionários", details: e.message });
  }
});


app.post('/api/employees', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  const { name, email, position, role, workload, startTime, lunchDuration, phone, schedules, actorName } = req.body;
  try {
    const existing = await prisma.employee.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: "E-mail já cadastrado no sistema." });

    const employee = await prisma.employee.create({
      data: {
        companyId,
        name,
        email,
        position,
        role: role || 'COLABORADOR',
        workload: workload ? parseFloat(String(workload)) : 8.0,
        startTime: startTime || "08:00",
        lunchDuration: lunchDuration ? parseInt(String(lunchDuration)) : 60,
        phone: phone || "",
        isExternal: !!req.body.isExternal,
        schedules: schedules ? {
          create: schedules.map((s: any) => ({
            dayOfWeek: s.dayOfWeek,
            workload: parseFloat(String(s.workload)),
            startTime: s.startTime || "08:00",
            lunchDuration: parseInt(String(s.lunchDuration || 60))
          }))
        } : undefined
      }
    });

    res.status(201).json(employee);

    await createAuditLog(companyId, 'CRIOU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { name: employee.name, email: employee.email });
  } catch (e: any) {
    console.error("ERRO POST /employees:", e);
    res.status(500).json({ error: "Erro ao cadastrar.", details: e.message });
  }
});


app.patch('/api/employees/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { name, email, position, role, workload, startTime, lunchDuration, phone, schedules, actorName } = req.body;
  try {
    const employee = await prisma.employee.update({
      where: { id: req.params.id, companyId },
      data: { 
        name, 
        email, 
        position, 
        role,
        workload: workload ? parseFloat(String(workload)) : undefined,
        startTime: startTime || undefined,
        lunchDuration: lunchDuration ? parseInt(String(lunchDuration)) : undefined,
        phone: phone,
        isExternal: req.body.isExternal !== undefined ? !!req.body.isExternal : undefined,
        schedules: schedules ? {
          deleteMany: {},
          create: schedules.map((s: any) => ({
            dayOfWeek: s.dayOfWeek,
            workload: parseFloat(String(s.workload)),
            startTime: s.startTime || "08:00",
            lunchDuration: parseInt(String(s.lunchDuration || 60))
          }))
        } : undefined
      }
    });
    res.json(employee);

    await createAuditLog(companyId, 'EDITOU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { id: employee.id, name: employee.name });
  } catch (e: any) {
    console.error("ERRO PATCH /employees/:id:", e);
    res.status(500).json({ error: "Erro ao atualizar funcionário.", details: e.message });
  }
});


app.delete('/api/employees/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { actorName } = req.body || {};
  try {
    await prisma.employee.delete({ 
      where: { id: req.params.id, companyId } 
    });
    res.json({ success: true });

    await createAuditLog(companyId, 'EXCLUIU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { id: req.params.id });
  } catch (e: any) {
    console.error("ERRO DELETE /employees/:id:", e);
    res.status(500).json({ error: "Erro ao excluir.", details: e.message });
  }
});

app.patch('/api/employees/:id/face', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { image_base64, faceDescriptor } = req.body;
  
  if (!image_base64 && !faceDescriptor) {
    return res.status(400).json({ error: "Nenhum dado biométrico recebido (foto ou descritor)." });
  }

  try {
    let descriptor = faceDescriptor;

    // Se veio imagem, extrai o descriptor
    if (!descriptor && image_base64) {
      if (!faceEngine || !faceEngine.isLoaded) {
        return res.status(503).json({ error: "Motor de biometria ainda carregando no servidor." });
      }
      descriptor = await faceEngine.getDescriptorFromImage(image_base64);
      if (!descriptor) return res.status(400).json({ error: "Rosto não detectado na imagem enviada." });
    }

    const employee = await prisma.employee.update({
      where: { id: req.params.id, companyId },
      data: { faceDescriptor: JSON.stringify(descriptor) }
    });

    res.json({ success: true, message: "Biometria atualizada com sucesso." });
    await createAuditLog(companyId, 'CADASTROU_FACE', 'Employee', req.user?.name || 'Gestor', { employeeId: employee.id, employeeName: employee.name });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao salvar biometria.", details: err.message });
  }
});


app.post('/api/employees/bulk', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { employees, actorName } = req.body;

  if (!Array.isArray(employees)) {
    return res.status(400).json({ error: "Formato inválido. Esperado um array de funcionários." });
  }

  try {
    const results = [];
    for (const emp of employees) {
      const { name, email, position, role, workload, startTime, lunchDuration, phone, isExternal } = emp;
      
      try {
        const existing = await prisma.employee.findUnique({ where: { email } });
        if (existing) {
          results.push({ email, status: "error", message: "E-mail já cadastrado" });
          continue;
        }

        const created = await prisma.employee.create({
          data: {
            companyId,
            name,
            email,
            position,
            role: role || 'COLABORADOR',
            workload: workload ? parseFloat(String(workload)) : 8.0,
            startTime: startTime || "08:00",
            lunchDuration: lunchDuration ? parseInt(String(lunchDuration)) : 60,
            phone: phone || "",
            isExternal: !!isExternal
          }
        });
        results.push({ email, status: "success", id: created.id });
      } catch (err: any) {
        results.push({ email, status: "error", message: err.message });
      }
    }

    await createAuditLog(companyId, 'CRIOU_FUNCIONARIOS_EM_MASSA', 'Employee', actorName || 'Gestor', { count: results.filter(r => r.status === 'success').length });
    
    res.json({ results });
  } catch (e: any) {
    res.status(500).json({ error: "Erro no processamento em massa", details: e.message });
  }
});


// ==========================================
// LÓGICA DE PONTO (RECONHECIMENTO FACIAL)
// ==========================================

function getDistance(desc1: number[], desc2: number[]) {
  return Math.sqrt(desc1.reduce((acc, val, i) => acc + Math.pow(val - desc2[i], 2), 0));
}


app.post('/api/checkin', authMiddleware, async (req: any, res) => {
  const companyId = (req.companyId || req.headers['x-tenant-id'] || "").toString().trim();
  if (!companyId || companyId === "null" || companyId === "undefined") {
    return res.status(400).json({ 
      error: "Configuração de empresa necessária.",
      debug: `H:${!!req.headers['x-tenant-id']} R:${!!req.companyId} V:${companyId}`
    });
  }

  const { image_base64, timestamp, latitude, longitude } = req.body;
  if (!image_base64) return res.status(400).json({ error: "Imagem não recebida." });

  try {
    // 1. EXTRAÇÃO DE EMBEDDING NO SERVIDOR (USANDO MOTOR DINÂMICO)
    if (!faceEngine || !faceEngine.isLoaded) {
      const diag = !faceEngine ? `MODULO_AUSENTE(${engineError || 'Erro Desconhecido'})` : (faceEngine.lastError || "CARREGANDO_MODELOS");
      return res.status(503).json({ 
        error: `SISTEMA EM INICIALIZAÇÃO [${diag}]`,
        details: diag
      });
    }
    
    const probeDescriptor = await faceEngine.getDescriptorFromImage(image_base64);
    if (!probeDescriptor) return res.status(400).json({ error: "Rosto não identificado na foto." });

    // 2. BUSCA TODOS OS EMBEDDINGS DA EMPRESA
    const dbEmployees = await prisma.employee.findMany({
      where: { companyId, faceDescriptor: { not: null } },
      select: { id: true, name: true, faceDescriptor: true, isExternal: true, phone: true, email: true }
    });

    if (dbEmployees.length === 0) return res.status(404).json({ error: "Nenhum funcionário com biometria cadastrada." });

    // 3. COMPARAÇÃO NO SERVIDOR
    let bestMatch: any = null;
    let minDistance = 2.0;
    const THRESHOLD = 0.55;

    for (const emp of dbEmployees) {
      try {
        const savedEmbedding = JSON.parse(emp.faceDescriptor!);
        const distance = faceEngine.calculateDistance(probeDescriptor, savedEmbedding);
        if (distance < minDistance) {
          minDistance = distance;
          bestMatch = emp;
        }
      } catch (err) {}
    }

    if (!bestMatch || minDistance > THRESHOLD) {
      return res.status(404).json({ error: "Rosto não identificado" });
    }

    // 4. RESTANTE DA LÓGICA DE SEGURANÇA E REGISTRO...
    const settings = await prisma.setting.findMany({ where: { companyId } });
    const allowedIp = settings.find(s => s.key === 'ALLOWED_IP')?.value;
    const companyLat = settings.find(s => s.key === 'COMPANY_LAT')?.value;
    const companyLong = settings.find(s => s.key === 'COMPANY_LONG')?.value;
    const allowedRadius = settings.find(s => s.key === 'ALLOWED_RADIUS_METERS')?.value;
    const disableGeo = settings.find(s => s.key === 'DISABLE_GEO_CHECK')?.value === 'true';
    const disableIp = settings.find(s => s.key === 'DISABLE_IP_CHECK')?.value === 'true';

    const clientIp = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || "").split(',')[0].trim();
    const cleanIp = clientIp.replace(/^.*:/, '');
    
    let pointStatus = "VERIFICADO";

    if (!bestMatch.isExternal) {
      if (!disableIp && allowedIp && allowedIp.trim() !== "") {
        if (cleanIp !== allowedIp.trim()) pointStatus = "REDE_DESCONHECIDA";
      }

      if (!disableGeo && companyLat && companyLong && allowedRadius) {
        if (latitude && longitude) {
          const distance = calculateDistance(parseFloat(companyLat), parseFloat(companyLong), latitude, longitude);
          if (distance > parseFloat(allowedRadius)) pointStatus = "FORA_DO_LOCAL";
        } else {
          pointStatus = "SEM_GPS";
        }
      }
    }

    // 6. REGISTRO DO PONTO
    const punchTime = timestamp ? new Date(timestamp) : new Date();
    const startOfDay = new Date(punchTime);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(punchTime);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const logsToday = await prisma.timeLog.findMany({
      where: {
        companyId,
        employeeId: bestMatch.id,
        timestamp: { gte: startOfDay, lte: endOfDay }
      },
      orderBy: { timestamp: 'asc' }
    });

    if (logsToday.length > 0) {
      const lastPunch = logsToday[logsToday.length - 1].timestamp;
      const diffMs = Math.abs(punchTime.getTime() - lastPunch.getTime());
      if (diffMs < 5 * 1000) {
        const remaining = 5 - Math.floor(diffMs / 1000);
        return res.status(403).json({ 
          error: `Aguarde ${remaining}s entre as batidas.`,
          details: `Diff: ${diffMs}ms | T1: ${punchTime.toISOString()} | T2: ${lastPunch.toISOString()}`
        });
      }
    }

    const types = ['Entrada', 'Saída Almoço', 'Retorno', 'Saída'];
    if (logsToday.length >= 4) {
      return res.status(403).json({ error: "Limite de 4 registros diários atingido." });
    }
    const nextType = types[logsToday.length];

    const latNum = latitude ? parseFloat(String(latitude)) : null;
    const longNum = longitude ? parseFloat(String(longitude)) : null;

    const log = await prisma.timeLog.create({
      data: {
        companyId,
        employeeId: bestMatch.id,
        employeeName: bestMatch.name,
        recordType: nextType,
        timestamp: punchTime,
        ip: cleanIp,
        latitude: latNum,
        longitude: longNum,
        status: pointStatus
      }
    });

    res.json({ 
      message: `Reconhecido: ${bestMatch.name}`, 
      type: nextType,
      logsToday: [...logsToday, log].map(l => ({ type: l.recordType, time: l.timestamp }))
    });
    sendPunchVoucher(companyId, bestMatch, log);

  } catch (e: any) {
    console.error("❌ [CRITICAL] ERRO NO CHECKIN:", e);
    res.status(500).json({ 
      error: "Erro no servidor de ponto.", 
      details: e.message 
    });
  }
});

// ==========================================
// ROTAS DE RELATÓRIOS E AUDITORIA
// ==========================================

app.get('/api/reports', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  try {
    const logs = await prisma.timeLog.findMany({
      where: { companyId },
      orderBy: { timestamp: 'desc' },
      include: {
        employee: {
          select: {
            position: true,
            role: true,
            workload: true,
            startTime: true,
            lunchDuration: true
          }
        }
      }
    });

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao gerar relatório.", details: err.message });
  }
});


app.patch('/api/logs/:id/reason', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { reason } = req.body;
  try {
    const log = await prisma.timeLog.update({
      where: { id: req.params.id, companyId },
      data: { reason: String(reason) }
    });
    res.json(log);
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao salvar motivo.", details: err.message });
  }
});


// ==========================================
// ROTAS DE JUSTIFICATIVAS E ABONOS (V6.4)
// ==========================================

app.post('/api/justifications', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  const { employeeId, date, reason, approvedBy, type, isGestorOverride } = req.body;
  
  try {
    const today = new Date();
    const targetDate = new Date(date + 'T12:00:00');
    
    const todayStr = today.toISOString().split('T')[0];
    if (date > todayStr) {
      return res.status(400).json({ error: "Não é possível justificar uma data futura." });
    }

    if (!isGestorOverride) {
      const deadlineDate = await getDeadlineDate(companyId, targetDate.getMonth(), targetDate.getFullYear());
      
      const isPastMonth = today.getFullYear() > targetDate.getFullYear() || 
                         (today.getFullYear() === targetDate.getFullYear() && today.getMonth() > targetDate.getMonth());
      
      if (isPastMonth && today > deadlineDate) {
        return res.status(403).json({ 
          error: "Prazo expirado.", 
          details: `O prazo para justificativas deste mês encerrou em ${deadlineDate.toLocaleDateString('pt-BR')}. Apenas um Gestor pode realizar este ajuste.` 
        });
      }
    }

    await prisma.justification.updateMany({
      where: { companyId, employeeId, date },
      data: { active: false }
    });

    const justification = await prisma.justification.create({
      data: { 
        companyId,
        employeeId, 
        date, 
        reason, 
        type: type || 'ABONO',
        approvedBy: approvedBy || 'Admin',
        active: true 
      }
    });

    res.json(justification);

    await createAuditLog(companyId, 'JUSTIFICOU_DIA', 'Justification', approvedBy || 'Gestor', { 
      employeeId, 
      date, 
      type: type || 'ABONO',
      isGestorOverride: !!isGestorOverride 
    });
  } catch (err: any) {
    console.error("ERRO POST /api/justifications:", err);
    res.status(500).json({ error: "Erro ao salvar justificativa.", details: err.message });
  }
});


app.get('/api/justifications/:employeeId/:date', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { employeeId, date } = req.params;
  try {
    const history = await prisma.justification.findMany({
      where: { companyId, employeeId, date },
      orderBy: { createdAt: 'desc' }
    });
    res.json(history);
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao buscar histórico.", details: err.message });
  }
});

app.delete('/api/justifications/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { actorName } = req.query;
  try {
    const deleted = await prisma.justification.delete({
      where: { id: req.params.id, companyId }
    });
    res.json({ success: true });

    await createAuditLog(companyId, 'EXCLUIU_JUSTIFICATIVA', 'Justification', (actorName as string) || 'Gestor', { 
      id: deleted.id, 
      employeeId: deleted.employeeId, 
      date: deleted.date 
    });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao excluir justificativa.", details: err.message });
  }
});



// ROTAS DE CONFIGURAÇÕES E FERIADOS
app.get('/api/holidays', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  try {
    const holidays = await prisma.holiday.findMany({ 
      where: { companyId },
      orderBy: { date: 'asc' } 
    });
    res.json(holidays);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/holidays', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { name, date, actorName } = req.body;
  try {
    const holiday = await prisma.holiday.create({ 
      data: { companyId, name, date } 
    });
    res.json(holiday);
    await createAuditLog(companyId, 'CRIOU_FERIADO', 'Holiday', actorName || 'Gestor', { name, date });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/holidays/:id', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const actorName = req.query.actorName as string;
  try {
    const holiday = await prisma.holiday.delete({ 
      where: { id: req.params.id, companyId } 
    });
    res.json({ success: true });
    await createAuditLog(companyId, 'EXCLUIU_FERIADO', 'Holiday', actorName || 'Gestor', { id: req.params.id, name: holiday.name });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


app.get('/api/settings', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  try {
    const settings = await prisma.setting.findMany({ where: { companyId } });
    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  const { entries, actorName } = req.body; 
  try {
    for (const [key, value] of Object.entries(entries)) {
      await prisma.setting.upsert({
        where: { companyId_key: { companyId, key } },
        update: { value: String(value) },
        create: { companyId, key, value: String(value) }
      });
    }
    res.json({ success: true });

    await createAuditLog(companyId, 'ALTEROU_CONFIGURACOES', 'Setting', actorName || 'Gestor', entries);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


// ==========================================
// ANALYTICS & AUDITORIA (V7.0)
// ==========================================

app.get('/api/audit', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  try {
    const logs = await prisma.auditLog.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


app.get('/api/analytics/dashboard', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  if (!companyId) return res.status(400).json({ error: "Empresa não identificada." });

  try {
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last7Days.push(d.toISOString().split('T')[0]);
    }

    const chartData = await Promise.all(last7Days.map(async date => {
      const start = new Date(date + 'T00:00:00');
      const end = new Date(date + 'T23:59:59');
      
      const count = await prisma.timeLog.count({
        where: { companyId, timestamp: { gte: start, lte: end } }
      });

      return {
        date: new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }),
        fullDate: date,
        count
      };
    }));

    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - 7);
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];

    const [incompleteLogs, equipeCount, weekJustifications] = await Promise.all([
      prisma.timeLog.findMany({
        where: { companyId, timestamp: { gte: startOfWeek } }
      }),
      prisma.employee.count({ where: { companyId } }),
      prisma.justification.findMany({
        where: { companyId, active: true, date: { gte: startOfWeekStr } }
      })
    ]);

    const incompleteBatidas = Array.from(new Set(incompleteLogs.map(l => `${l.employeeId}_${l.timestamp.toISOString().split('T')[0]}`)))
      .filter(key => {
        const count = incompleteLogs.filter(l => `${l.employeeId}_${l.timestamp.toISOString().split('T')[0]}` === key).length;
        if (count % 2 === 0) return false;
        const [empId, date] = key.split('_');
        const hasJustification = weekJustifications.some(j => j.employeeId === empId && j.date === date);
        return !hasJustification;
      }).length;

    res.json({
      chartData,
      alerts: {
        incompleteBatidas,
        absencesToday: 0
      }
    });
  } catch (err: any) {
    console.error("Erro dashboard analytics:", err);
    res.status(500).json({ error: err.message });
  }
});


// ==========================================
// BANCO DE HORAS (LEGADO)
// ==========================================

app.post('/api/settings/test-email', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { to } = req.body;
  if (!to) return res.status(400).json({ error: "E-mail de destino não informado." });

  try {
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; overflow: hidden;">
        <div style="background: #03DAC6; padding: 30px; text-align: center;">
          <h1 style="color: #000; margin: 0; font-size: 24px;">Teste de E-mail</h1>
        </div>
        <div style="padding: 30px; color: #333;">
          <p>Olá,</p>
          <p>Este é um e-mail de teste disparado pelo sistema Ponto MG.</p>
          <p>Se você recebeu isso, significa que a configuração de e-mail (SMTP/EmailJS) está funcionando perfeitamente!</p>
        </div>
      </div>
    `;
    await sendEmail(companyId, to, "Teste de Configuração - Ponto MG", html);
    res.json({ success: true, message: "E-mail enviado com sucesso! Verifique sua caixa de entrada (e a pasta de Spam)." });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao enviar e-mail de teste.", details: err.message });
  }
});

app.post('/api/reports/send-monthly', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const { employeeId, reportMonth } = req.body;
  try {
    await sendMonthlyReports(companyId, employeeId, reportMonth);
    res.json({ success: true, message: `Relatórios mensais disparados com sucesso ${employeeId ? 'para o funcionário selecionado' : 'para todos os funcionários'}.` });
  } catch (err: any) {
    res.status(500).json({ error: "Erro ao disparar relatórios.", details: err.message });
  }
});


app.get('/api/reports/analytics', authMiddleware, async (req: any, res) => {
  const activeTenantId = req.companyId;
  if (!activeTenantId) return res.status(400).json({ error: "[ANALYTICS] Empresa não identificada." });


  const { employeeId, startDate, endDate } = req.query;

  try {
    const where: any = { companyId: activeTenantId };
    if (employeeId) where.employeeId = employeeId;
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate as string);
      if (endDate) where.timestamp.lte = new Date(endDate as string);
    }

    const employees = employeeId 
      ? [await prisma.employee.findFirst({ where: { id: employeeId as string, companyId: activeTenantId }, include: { schedules: true } })]
      : await prisma.employee.findMany({ where: { companyId: activeTenantId }, include: { schedules: true } });

    const holidays = await getHolidaysForYear(activeTenantId, new Date().getFullYear());


    const [logs, justifications, firstLog] = await Promise.all([
      prisma.timeLog.findMany({ where, orderBy: { timestamp: 'asc' } }),
      prisma.justification.findMany({ 
        where: { 
          companyId: activeTenantId,
          employeeId: employeeId ? (employeeId as string) : undefined,
          active: true
        } 
      }),

      prisma.timeLog.findFirst({ where: { companyId: activeTenantId }, orderBy: { timestamp: 'asc' } })

    ]);


    let systemStartDate: string | null = null;
    if (firstLog) {
      const parts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(firstLog.timestamp).split('/');
      systemStartDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    // 3. Verificação de "Mês Congelado"
    const firstDate = new Date(startDate as string + 'T12:00:00');
    console.log(`🔍 [REPORTS] Calling deadline with: ${activeTenantId}, type: ${typeof activeTenantId}`);
    const deadlineDate = await getDeadlineDate(activeTenantId, firstDate.getMonth(), firstDate.getFullYear());



    const isFrozen = new Date() > deadlineDate;

    // 4. Gera a lista de datas (Calendário) com timezone fixo para evitar que a meia-noite zere para o dia seguinte errado
    const today = new Date();
    const todayStrParts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(today).split('/');
    const todayStr = `${todayStrParts[2]}-${todayStrParts[1]}-${todayStrParts[0]}`;
    
    const endStr = new Date(endDate as string + 'T12:00:00').toISOString().split('T')[0];
    const calendarDates: string[] = [];
    let currStr = new Date(startDate as string + 'T12:00:00').toISOString().split('T')[0];
    let currDateObj = new Date(currStr + 'T12:00:00');
    
    while (currStr <= endStr && currStr <= todayStr) {
      calendarDates.push(currStr);
      currDateObj.setDate(currDateObj.getDate() + 1);
      currStr = currDateObj.toISOString().split('T')[0];
    }

    const summary: any[] = [];
    
    // Filtra apenas os colaboradores que possuem algum log ou justificativa no período (para fase de testes)
    const activeEmployees = employees.filter(emp => 
      logs.some((l: any) => l.employeeId === emp.id) || 
      justifications.some((j: any) => j.employeeId === emp.id)
    );

    for (const dateKey of calendarDates) {
      for (const emp of activeEmployees) {
        if (!emp) continue;

        const dayLogs = logs.filter(l => {
          const lDate = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(l.timestamp).split('/').reverse().join('-');
          return l.employeeId === emp.id && lDate === dateKey;
        });

        const justification = justifications.find(j => j.employeeId === emp.id && j.date === dateKey);
        
        const dayDate = new Date(dateKey + 'T12:00:00');
        const dayOfWeek = dayDate.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const isHoliday = holidays.includes(dateKey);
        const isBusinessDay = !isWeekend && !isHoliday;

        let totalMinutes = 0;
        let lunchExtraMinutes = 0;
        let lunchDebtMinutes = 0;
        let delayMinutes = 0;
        let arrivalStatus = "Normal";
        let arrivalTime = "";
        let balance = 0;
        let status = "Normal";

        const customSchedule = (emp as any).schedules?.find((s: any) => s.dayOfWeek === dayOfWeek);
        
        const currentWorkload = customSchedule ? customSchedule.workload : (emp.workload || 8.0);
        const currentStartTime = customSchedule ? customSchedule.startTime : (emp.startTime || "08:00");
        const currentLunch = customSchedule ? customSchedule.lunchDuration : (emp.lunchDuration || 60);

        if (dayLogs.length > 0) {
          const firstPunch = new Date(dayLogs[0].timestamp);
          arrivalTime = firstPunch.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

          const [h, m] = currentStartTime.split(':').map(Number);
          const officialStart = new Date(firstPunch);
          officialStart.setHours(h, m, 0, 0);

          if (firstPunch > officialStart) {
            delayMinutes = (firstPunch.getTime() - officialStart.getTime()) / (1000 * 60);
            arrivalStatus = "ATRASO";
          }

          for (let i = 0; i < dayLogs.length - 1; i += 2) {
            const s = new Date(dayLogs[i].timestamp).getTime();
            const e = new Date(dayLogs[i+1].timestamp).getTime();
            totalMinutes += (e - s) / (1000 * 60);
          }

          if (dayLogs.length >= 3) {
            const out = new Date(dayLogs[1].timestamp).getTime();
            const ins = new Date(dayLogs[2].timestamp).getTime();
            const actual = (ins - out) / (1000 * 60);
            const diff = actual - currentLunch;
            if (diff < 0) lunchExtraMinutes = Math.abs(diff);
            else if (diff > 0) lunchDebtMinutes = diff;
          }

          const expectedMinutes = currentWorkload * 60;
          const effective = totalMinutes + lunchExtraMinutes - lunchDebtMinutes - delayMinutes;
          balance = isBusinessDay ? (effective - expectedMinutes) : effective;
          
          // Limita o saldo negativo máximo à carga horária do dia (-8h)
          if (balance < -expectedMinutes) balance = -expectedMinutes;
          status = balance >= 0 ? "Extra" : "Débito";

        } else if (isBusinessDay) {
          const empParts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(emp.createdAt).split('/');
          const empCreatedStr = `${empParts[2]}-${empParts[1]}-${empParts[0]}`;
          
          if (dateKey === todayStr) {
            balance = 0;
            status = "Em Aberto"; // O dia atual não pode ser Falta se ainda não terminou
          } else if (systemStartDate && dateKey < systemStartDate) {
            balance = 0;
            status = "Pré-Sistema";
          } else if (dateKey < empCreatedStr) {
            balance = 0;
            status = "Não Vinculado";
          } else {
            balance = -currentWorkload * 60;
            status = "Falta";
          }
        }

        if (justification) {
          if (justification.type === 'FERIAS') {
            balance = 0;
            status = "Férias";
          } else if (justification.type === 'FOLGA') {
            balance = 0;
            status = "Folga";
          } else if (justification.type === 'ABONO') {
            if (balance < 0) balance = 0;
            status = "Justificado";
          }
        }

        if (dateKey === todayStr && dayLogs.length > 0 && (dayLogs.length < 4 || dayLogs.length % 2 !== 0)) {
          status = "Em Aberto";
          balance = 0; // Não mostra saldo negativo enquanto o dia está acontecendo
        }

        summary.push({
          employeeId: emp.id,
          employeeName: emp.name,
          date: dateKey,
          items: dayLogs,
          totalMinutes,
          workedHours: (totalMinutes / 60).toFixed(2),
          balanceMinutes: Math.round(balance),
          delayMinutes: Math.round(delayMinutes),
          arrivalStatus,
          arrivalTime,
          status,
          isComplete: dayLogs.length >= 4 || status === 'Férias' || status === 'Folga' || status === 'Justificado',
          justification: justification?.reason || null,
          justificationType: justification?.type || null
        });
      }
    }

    res.json({ isFrozen, days: summary });

  } catch (err: any) {
    console.error("Erro analytics:", err);
    res.status(500).json({ error: "Erro ao gerar analytics.", details: err.message });
  }
});

// ==========================================
// AUTOMAÇÃO DE RELATÓRIOS MENSAIS (V8.5)
// ==========================================

async function sendMonthlyReports(targetCompanyId?: string, targetEmployeeId?: string, targetMonthStr?: string) {
  console.log("📅 [CRON/MANUAL] Iniciando geração de relatórios mensais multi-tenant...");
  try {
    const companies = targetCompanyId 
      ? await prisma.company.findMany({ where: { id: targetCompanyId, active: true } })
      : await prisma.company.findMany({ where: { active: true } });
      
    let targetMonth: Date;
    if (targetMonthStr) {
      const [year, month] = targetMonthStr.split('-');
      targetMonth = new Date(Number(year), Number(month) - 1, 1);
    } else {
      const today = new Date();
      targetMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    }
    
    const monthName = targetMonth.toLocaleString('pt-BR', { month: 'long', year: 'numeric' });

    for (const company of companies) {
      const employeeWhere: any = { companyId: company.id };
      if (targetEmployeeId) employeeWhere.id = targetEmployeeId;
      
      const employees = await prisma.employee.findMany({ 
        where: employeeWhere,
        include: { schedules: true }
      });
      const holidays = await getHolidaysForYear(company.id, targetMonth.getFullYear());
      
      const startOfLastMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
      const endOfLastMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
      const startStr = startOfLastMonth.toISOString().split('T')[0];
      const endStr = endOfLastMonth.toISOString().split('T')[0];

      console.log(`🏢 Processando empresa: ${company.name} (${employees.length} funcionários)`);

      for (const emp of employees) {
        // Busca logs e justificativas do mês anterior para este funcionário
        const [logs, justifications] = await Promise.all([
          prisma.timeLog.findMany({ 
            where: { 
              employeeId: emp.id, 
              timestamp: { gte: startOfLastMonth, lte: new Date(endOfLastMonth.getTime() + 86399999) } 
            },
            orderBy: { timestamp: 'asc' }
          }),
          prisma.justification.findMany({
            where: { employeeId: emp.id, date: { gte: startStr, lte: endStr }, active: true }
          })
        ]);

        // Ignora funcionários que não bateram nenhum ponto (e não têm justificativa) no período
        if (logs.length === 0 && justifications.length === 0) continue;

        let totalWorkedMinutes = 0;
        let totalExpectedMinutes = 0;
        let totalBalanceMinutes = 0;

        // Loop pelos dias do mês para calcular o saldo
        let curr = new Date(startOfLastMonth);
        while (curr <= endOfLastMonth) {
          const dateKey = curr.toISOString().split('T')[0];
          const dayOfWeek = curr.getDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const isHoliday = holidays.includes(dateKey);
          const isBusinessDay = !isWeekend && !isHoliday;

          const dayLogs = logs.filter(l => l.timestamp.toISOString().split('T')[0] === dateKey);
          const justification = justifications.find(j => j.date === dateKey);

          const customSchedule = (emp as any).schedules?.find((s: any) => s.dayOfWeek === dayOfWeek);
          const currentWorkload = customSchedule ? customSchedule.workload : (emp.workload || 8.0);
          const currentLunch = customSchedule ? customSchedule.lunchDuration : (emp.lunchDuration || 60);

          let dayWorkedMinutes = 0;
          if (dayLogs.length >= 2) {
            for (let i = 0; i < dayLogs.length - 1; i += 2) {
              const s = new Date(dayLogs[i].timestamp).getTime();
              const e = new Date(dayLogs[i+1].timestamp).getTime();
              dayWorkedMinutes += (e - s) / (1000 * 60);
            }
            
            // Ajuste de almoço (se bateu 3 ou mais pontos)
            if (dayLogs.length >= 3) {
              const out = new Date(dayLogs[1].timestamp).getTime();
              const ins = new Date(dayLogs[2].timestamp).getTime();
              const actualLunch = (ins - out) / (1000 * 60);
              const lunchDiff = actualLunch - currentLunch;
              if (lunchDiff < 0) dayWorkedMinutes += Math.abs(lunchDiff); // Ganhou tempo
              else if (lunchDiff > 0) dayWorkedMinutes -= lunchDiff; // Perdeu tempo
            }
          }

          let balance = 0;
          if (dayWorkedMinutes > 0) {
            const expected = currentWorkload * 60;
            balance = isBusinessDay ? (dayWorkedMinutes - expected) : dayWorkedMinutes;
          } else if (isBusinessDay && !justification) {
            balance = -currentWorkload * 60;
          }

          // Limita o saldo negativo máximo à carga horária do dia (-8h)
          if (balance < -(currentWorkload * 60)) balance = -(currentWorkload * 60);

          // Se justificado, o saldo do dia zera (abono)
          if (justification && balance < 0) balance = 0;

          totalWorkedMinutes += dayWorkedMinutes;
          totalBalanceMinutes += balance;
          
          curr.setDate(curr.getDate() + 1);
        }

        const workedHours = Math.floor(totalWorkedMinutes / 60);
        const workedMins = Math.round(totalWorkedMinutes % 60);
        const balanceHours = Math.floor(Math.abs(totalBalanceMinutes) / 60);
        const balanceMins = Math.round(Math.abs(totalBalanceMinutes) % 60);
        const balanceSign = totalBalanceMinutes >= 0 ? "+" : "-";

        const message = `Olá *${emp.name}*!\n\nSeu fechamento de ponto referente a *${monthName}* na empresa *${company.name}* foi concluído:\n\n⏱️ Total Trabalhado: *${workedHours}h ${workedMins}m*\n⚖️ Saldo do Mês: *${balanceSign}${balanceHours}h ${balanceMins}m*\n\n_Este é um resumo automático enviado pelo sistema Ponto MG._`;
        
        if (emp.phone) {
          await sendWhatsApp(company.id, emp.phone, message);
        }

        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 10px; overflow: hidden;">
            <div style="background: #03DAC6; padding: 30px; text-align: center;">
              <h1 style="color: #000; margin: 0; font-size: 24px;">Relatório Mensal de Ponto</h1>
              <p style="color: rgba(0,0,0,0.6); margin: 5px 0;">Empresa: ${company.name}</p>
              <p style="color: rgba(0,0,0,0.6); margin: 5px 0;">Referente a ${monthName}</p>
            </div>
            <div style="padding: 30px; color: #333;">
              <p>Olá, <strong>${emp.name}</strong>.</p>
              <p>Seu fechamento de ponto do mês anterior foi concluído com os seguintes resultados:</p>
              <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #03DAC6;">
                <p style="margin: 5px 0;"><strong>Total Trabalhado:</strong> ${workedHours}h ${workedMins}m</p>
                <p style="margin: 5px 0;"><strong>Saldo do Mês:</strong> ${balanceSign}${balanceHours}h ${balanceMins}m</p>
                <p style="margin: 5px 0;"><strong>Período:</strong> ${monthName}</p>
              </div>
              <p>Em caso de dúvidas, entre em contato com o RH da empresa.</p>
            </div>
          </div>
        `;

        if (emp.email) {
          await sendEmail(company.id, emp.email, `Relatório Mensal de Ponto - ${monthName}`, emailHtml);
        }
      }
    }
    console.log(`✅ [CRON/MANUAL] Relatórios mensais processados${targetCompanyId ? ` para a empresa ${targetCompanyId}` : ' para todas as empresas'}.`);
  } catch (err: any) {
    console.error("❌ [CRON/MANUAL] Erro ao processar relatórios mensais:", err.message);
  }
}

async function sendWeeklyReports() {
  console.log("📅 [CRON] Iniciando geração de relatórios semanais...");
  try {
    const companies = await prisma.company.findMany({ where: { active: true } });
    const today = new Date();
    
    // Calcula a semana passada (Segunda a Domingo)
    const lastMonday = new Date(today);
    lastMonday.setDate(today.getDate() - today.getDay() - 6); // Volta para a segunda anterior
    lastMonday.setHours(0, 0, 0, 0);
    
    const lastSunday = new Date(lastMonday);
    lastSunday.setDate(lastMonday.getDate() + 6);
    lastSunday.setHours(23, 59, 59, 999);

    const periodStr = `${lastMonday.toLocaleDateString('pt-BR')} a ${lastSunday.toLocaleDateString('pt-BR')}`;
    const startStr = lastMonday.toISOString().split('T')[0];
    const endStr = lastSunday.toISOString().split('T')[0];

    for (const company of companies) {
      const employees = await prisma.employee.findMany({ 
        where: { companyId: company.id },
        include: { schedules: true }
      });
      const holidays = await getHolidaysForYear(company.id, lastMonday.getFullYear());

      for (const emp of employees) {
        const [logs, justifications] = await Promise.all([
          prisma.timeLog.findMany({ 
            where: { 
              employeeId: emp.id, 
              timestamp: { gte: lastMonday, lte: lastSunday } 
            },
            orderBy: { timestamp: 'asc' }
          }),
          prisma.justification.findMany({
            where: { employeeId: emp.id, date: { gte: startStr, lte: endStr }, active: true }
          })
        ]);

        // Ignora funcionários que não bateram nenhum ponto no período
        if (logs.length === 0 && justifications.length === 0) continue;

        let totalWorkedMinutes = 0;
        let totalBalanceMinutes = 0;

        let curr = new Date(lastMonday);
        while (curr <= lastSunday) {
          const dateKey = curr.toISOString().split('T')[0];
          const dayOfWeek = curr.getDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const isHoliday = holidays.includes(dateKey);
          const isBusinessDay = !isWeekend && !isHoliday;

          const dayLogs = logs.filter(l => l.timestamp.toISOString().split('T')[0] === dateKey);
          const justification = justifications.find(j => j.date === dateKey);

          const customSchedule = (emp as any).schedules?.find((s: any) => s.dayOfWeek === dayOfWeek);
          const currentWorkload = customSchedule ? customSchedule.workload : (emp.workload || 8.0);
          const currentLunch = customSchedule ? customSchedule.lunchDuration : (emp.lunchDuration || 60);

          let dayWorkedMinutes = 0;
          if (dayLogs.length >= 2) {
            for (let i = 0; i < dayLogs.length - 1; i += 2) {
              const s = new Date(dayLogs[i].timestamp).getTime();
              const e = new Date(dayLogs[i+1].timestamp).getTime();
              dayWorkedMinutes += (e - s) / (1000 * 60);
            }
            if (dayLogs.length >= 3) {
              const out = new Date(dayLogs[1].timestamp).getTime();
              const ins = new Date(dayLogs[2].timestamp).getTime();
              const actualLunch = (ins - out) / (1000 * 60);
              const lunchDiff = actualLunch - currentLunch;
              if (lunchDiff < 0) dayWorkedMinutes += Math.abs(lunchDiff);
              else if (lunchDiff > 0) dayWorkedMinutes -= lunchDiff;
            }
          }

          let balance = 0;
          if (dayWorkedMinutes > 0) {
            const expected = currentWorkload * 60;
            balance = isBusinessDay ? (dayWorkedMinutes - expected) : dayWorkedMinutes;
          } else if (isBusinessDay && !justification) {
            balance = -currentWorkload * 60;
          }
          
          if (balance < -(currentWorkload * 60)) balance = -(currentWorkload * 60);
          if (justification && balance < 0) balance = 0;

          totalWorkedMinutes += dayWorkedMinutes;
          totalBalanceMinutes += balance;
          curr.setDate(curr.getDate() + 1);
        }

        const workedHours = Math.floor(totalWorkedMinutes / 60);
        const workedMins = Math.round(totalWorkedMinutes % 60);
        const balanceHours = Math.floor(Math.abs(totalBalanceMinutes) / 60);
        const balanceMins = Math.round(Math.abs(totalBalanceMinutes) % 60);
        const balanceSign = totalBalanceMinutes >= 0 ? "+" : "-";

        const message = `Olá *${emp.name}*!\n\nSeu resumo da *semana passada* (${periodStr}) chegou:\n\n⏱️ Horas Trabalhadas: *${workedHours}h ${workedMins}m*\n⚖️ Saldo da Semana: *${balanceSign}${balanceHours}h ${balanceMins}m*\n\n_Dica: Se houver divergência, procure o RH esta semana._`;
        
        if (emp.phone) {
          sendWhatsApp(company.id, emp.phone, message);
        }
      }
    }
    console.log("✅ [CRON] Todos os relatórios semanais foram disparados.");
  } catch (err: any) {
    console.error("❌ [CRON] Erro ao processar relatórios semanais:", err.message);
  }
}


// Agenda para todo dia 01 do mês às 08:00
cron.schedule('0 8 1 * *', () => {
  sendMonthlyReports();
});

// Agenda para toda Segunda-feira às 08:00
cron.schedule('0 8 * * 1', () => {
  sendWeeklyReports();
});

// Rota para capturar o IP atual e salvar como ALLOWED_IP
app.post('/api/settings/capture-ip', authMiddleware, async (req: any, res) => {
  const companyId = req.companyId;
  const clientIp = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || "").split(',')[0].trim();
  const cleanIp = clientIp.replace(/^.*:/, '');

  try {
    await prisma.setting.upsert({
      where: { companyId_key: { companyId, key: 'ALLOWED_IP' } },
      update: { value: cleanIp },
      create: { companyId, key: 'ALLOWED_IP', value: cleanIp }
    });

    res.json({ success: true, capturedIp: cleanIp });
    await createAuditLog(companyId, 'CONFIGUROU_REDE', 'Setting', 'Gestor', { ip: cleanIp });
  } catch (e: any) {
    res.status(500).json({ error: "Erro ao capturar IP", details: e.message });
  }
});

// ==========================================
// INICIALIZAÇÃO DO SERVIDOR
// ==========================================

// 9. Error Handler Global
app.use((err: any, req: any, res: any, next: any) => {
  console.error("🔥 Erro não tratado:", err);
  res.status(500).json({ error: "Erro interno do servidor", details: err.message });
});

const PORT = process.env.PORT || 3333;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 [BIO-SYNC V4.0] API Ponto MG ONLINE na porta ${PORT}`);
  console.log(`📡 Diagnóstico: /api/debug`);
});