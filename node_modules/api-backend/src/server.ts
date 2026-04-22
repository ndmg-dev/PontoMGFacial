import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';

// 1. Configuração de Fuso Horário
process.env.TZ = "America/Sao_Paulo";

// 2. Inicialização do Prisma (Supabase / PostgreSQL)
const prisma = new PrismaClient();

// ==========================================
// UTILITÁRIOS DE AUDITORIA E LOGS
// ==========================================

async function createAuditLog(action: string, entity: string, actor: string, details?: any) {
  try {
    await prisma.auditLog.create({
      data: {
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

async function getHolidaysForYear(year: number) {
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
    where: { date: { startsWith: String(year) } }
  });

  return [...new Set([...national, ...dbHolidays.map(h => h.date)])];
}

async function getDeadlineDate(month: number, year: number) {
  // 1. Busca a tolerância nas configurações (padrão 0)
  const setting = await prisma.setting.findUnique({ where: { key: 'DEADLINE_TOLERANCE' } });
  const tolerance = setting ? parseInt(setting.value) : 0;
  
  const holidays = await getHolidaysForYear(year); 
  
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
  
  const nextMonthHolidays = await getHolidaysForYear(targetYear);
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

const app = express();

// 3. Configuração de CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '50mb' }));

console.log('🐘 Conectando ao Supabase via Prisma...');

// Middleware para LOGAR TODAS AS REQUISIÇÕES (ajuda a debugar)
app.use((req, res, next) => {
  console.log(`📡 [${req.method}] ${req.url}`);
  next();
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

app.get('/api/stats', async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [equipe, batidas, presentesSnapshot] = await Promise.all([
      prisma.employee.count(),
      prisma.timeLog.count({ where: { timestamp: { gte: startOfDay } } }),
      prisma.timeLog.findMany({
        where: { timestamp: { gte: startOfDay } },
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

app.get('/api/logs', async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const logs = await prisma.timeLog.findMany({
      where: { timestamp: { gte: startOfDay } },
      orderBy: { timestamp: 'desc' },
      take: 10
    });

    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ROTAS DE EQUIPE
// ==========================================

app.get('/employees', async (req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        position: true,
        role: true,
        createdAt: true,
        faceDescriptor: false, // não retorna o descriptor bruto na listagem
      }
    });

    // Indica se tem biometria cadastrada sem expor o dado
    const result = await prisma.employee.findMany({ orderBy: { name: 'asc' } });
    const mapped = result.map(e => ({
      id: e.id,
      name: e.name,
      email: e.email,
      position: e.position,
      role: e.role,
      workload: e.workload ?? 8.0,
      startTime: e.startTime ?? "08:00",
      lunchDuration: e.lunchDuration ?? 60,
      createdAt: e.createdAt,
      faceDescriptor: !!e.faceDescriptor
    }));

    res.json(mapped);
  } catch (e: any) {
    console.error("ERRO GET /employees:", e);
    res.status(500).json({ error: "Erro ao buscar funcionários", details: e.message });
  }
});

app.post('/employees', async (req, res) => {
  const { name, email, position, role, workload, startTime, lunchDuration, actorName } = req.body;
  try {
    const existing = await prisma.employee.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: "E-mail já cadastrado." });

    const employee = await prisma.employee.create({
      data: {
        name,
        email,
        position,
        role: role || 'COLABORADOR',
        workload: workload ? parseFloat(String(workload)) : 8.0,
        startTime: startTime || "08:00",
        lunchDuration: lunchDuration ? parseInt(String(lunchDuration)) : 60
      }
    });

    res.status(201).json(employee);

    await createAuditLog('CRIOU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { name: employee.name, email: employee.email });
  } catch (e: any) {
    console.error("ERRO POST /employees:", e);
    res.status(500).json({ error: "Erro ao cadastrar.", details: e.message });
  }
});

app.patch('/employees/:id', async (req, res) => {
  const { name, email, position, role, workload, startTime, lunchDuration, actorName } = req.body;
  try {
    const employee = await prisma.employee.update({
      where: { id: req.params.id },
      data: { 
        name, 
        email, 
        position, 
        role,
        workload: workload ? parseFloat(String(workload)) : undefined,
        startTime: startTime || undefined,
        lunchDuration: lunchDuration ? parseInt(String(lunchDuration)) : undefined
      }
    });
    res.json(employee);

    await createAuditLog('EDITOU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { id: employee.id, name: employee.name });
  } catch (e: any) {
    console.error("ERRO PATCH /employees/:id:", e);
    res.status(500).json({ error: "Erro ao atualizar funcionário.", details: e.message });
  }
});

app.delete('/employees/:id', async (req, res) => {
  const { actorName } = req.body || {}; // req.body pode estar vazio no delete se não mandarem
  try {
    await prisma.employee.delete({ where: { id: req.params.id } });
    res.json({ success: true });

    await createAuditLog('EXCLUIU_FUNCIONARIO', 'Employee', actorName || 'Gestor', { id: req.params.id });
  } catch (e: any) {
    console.error("ERRO DELETE /employees/:id:", e);
    res.status(500).json({ error: "Erro ao excluir.", details: e.message });
  }
});

app.patch('/employees/:id/face', async (req, res) => {
  const { faceDescriptor } = req.body;
  try {
    await prisma.employee.update({
      where: { id: req.params.id },
      data: { faceDescriptor: JSON.stringify(faceDescriptor) }
    });
    res.json({ message: "Biometria salva!" });
  } catch (e: any) {
    console.error("ERRO PATCH /employees/:id/face:", e);
    res.status(500).json({ error: "Erro ao salvar biometria.", details: e.message });
  }
});

// ==========================================
// LÓGICA DE PONTO (RECONHECIMENTO FACIAL)
// ==========================================

function getDistance(desc1: number[], desc2: number[]) {
  return Math.sqrt(desc1.reduce((acc, val, i) => acc + Math.pow(val - desc2[i], 2), 0));
}

app.post('/checkin', async (req, res) => {
  const { faceDescriptor } = req.body;
  if (!faceDescriptor) return res.status(400).json({ error: "Rosto não detectado" });

  try {
    // Busca todos os funcionários com biometria cadastrada
    const employees = await prisma.employee.findMany({
      where: { faceDescriptor: { not: null } }
    });

    console.log(`📋 Total de rostos carregados do banco: ${employees.length}`);

    let bestMatch: any = null;
    let minDistanceFound = 2.0; 
    const THRESHOLD = 0.6;

    console.log("--- COMPARAÇÃO DE DADOS ---");
    console.log("AMOSTRA KIOSK (3 primeiros):", faceDescriptor?.slice(0, 3));

    for (const emp of employees) {
      try {
        const savedDescriptor = JSON.parse(emp.faceDescriptor!);
        
        if (emp === employees[0]) {
           console.log(`AMOSTRA BANCO (${emp.name}):`, savedDescriptor?.slice(0, 3));
        }
        
        const distance = getDistance(faceDescriptor, savedDescriptor);
        console.log(`DISTÂNCIA PARA ${emp.name}: ${distance.toFixed(4)}`);

        if (distance < minDistanceFound) {
          minDistanceFound = distance;
          bestMatch = emp;
        }
      } catch (err) {
        console.error("ERRO NO LOOP:", err);
      }
    }

    console.log(`🔍 Tentativa de reconhecimento: Menor distância encontrada = ${minDistanceFound.toFixed(4)} (Limite: ${THRESHOLD})`);

    if (!bestMatch || minDistanceFound > THRESHOLD) {
      return res.status(404).json({ error: "Rosto não reconhecido" });
    }

    // Verifica registros de hoje
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const logsToday = await prisma.timeLog.findMany({
      where: {
        employeeId: bestMatch.id,
        timestamp: { gte: startOfDay }
      },
      orderBy: { timestamp: 'asc' }
    });

    if (logsToday.length >= 4) {
      return res.status(403).json({ error: "Limite diário atingido." });
    }

    const types = ['Entrada', 'Saída Almoço', 'Retorno', 'Saída'];
    const nextType = types[logsToday.length];

    await prisma.timeLog.create({
      data: {
        employeeId: bestMatch.id,
        employeeName: bestMatch.name,
        recordType: nextType
      }
    });

    res.json({ message: `Reconhecido: ${bestMatch.name}`, type: nextType });
  } catch (e: any) {
    console.error("ERRO POST /api/check-in/facial:", e);
    res.status(500).json({ error: "Erro no servidor de ponto.", details: e.message });
  }
});

// ==========================================
// ROTAS DE RELATÓRIOS E AUDITORIA
// ==========================================

app.get('/api/reports', async (req, res) => {
  try {
    const logs = await prisma.timeLog.findMany({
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

app.patch('/api/logs/:id/reason', async (req, res) => {
  const { reason } = req.body;
  try {
    const log = await prisma.timeLog.update({
      where: { id: req.params.id },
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

app.post('/api/justifications', async (req, res) => {
  const { employeeId, date, reason, approvedBy, type, isGestorOverride } = req.body;
  
  try {
    const today = new Date();
    const targetDate = new Date(date + 'T12:00:00'); // Garante fuso neutro na comparação de data pura
    
    // 1. Bloqueia datas futuras
    const todayStr = today.toISOString().split('T')[0];
    if (date > todayStr) {
      return res.status(400).json({ error: "Não é possível justificar uma data futura." });
    }

    // 2. Valida prazo (D+X dias úteis conforme configuração)
    if (!isGestorOverride) {
      const deadlineDate = await getDeadlineDate(targetDate.getMonth(), targetDate.getFullYear());
      
      const isPastMonth = today.getFullYear() > targetDate.getFullYear() || 
                         (today.getFullYear() === targetDate.getFullYear() && today.getMonth() > targetDate.getMonth());
      
      if (isPastMonth) {
        // Se o mês já passou, verificamos se hoje já passou do prazo final (Deadline)
        if (today > deadlineDate) {
          return res.status(403).json({ 
            error: "Prazo expirado.", 
            details: `O prazo para justificativas deste mês encerrou em ${deadlineDate.toLocaleDateString('pt-BR')}. Apenas um Gestor pode realizar este ajuste.` 
          });
        }
      }
    }

    // 3. Inativa justificativas anteriores
    await prisma.justification.updateMany({
      where: { employeeId, date },
      data: { active: false }
    });

    // 4. Cria a nova justificativa
    const justification = await prisma.justification.create({
      data: { 
        employeeId, 
        date, 
        reason, 
        type: type || 'ABONO',
        approvedBy: approvedBy || 'Admin',
        active: true 
      }
    });

    res.json(justification);

    await createAuditLog('JUSTIFICOU_DIA', 'Justification', approvedBy || 'Gestor', { 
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

// ROTAS DE CONFIGURAÇÕES E FERIADOS
app.get('/api/holidays', async (req, res) => {
  try {
    const holidays = await prisma.holiday.findMany({ orderBy: { date: 'asc' } });
    res.json(holidays);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/holidays', async (req, res) => {
  const { name, date, actorName } = req.body;
  try {
    const holiday = await prisma.holiday.create({ data: { name, date } });
    res.json(holiday);
    await createAuditLog('CRIOU_FERIADO', 'Holiday', actorName || 'Gestor', { name, date });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/holidays/:id', async (req, res) => {
  try {
    await prisma.holiday.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/settings', async (req, res) => {
  try {
    const settings = await prisma.setting.findMany();
    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings', async (req, res) => {
  const { entries, actorName } = req.body; 
  console.log("💾 [SETTINGS] Recebido para salvar:", entries);
  try {
    for (const [key, value] of Object.entries(entries)) {
      await prisma.setting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) }
      });
    }
    res.json({ success: true });

    await createAuditLog('ALTEROU_CONFIGURACOES', 'Setting', actorName || 'Gestor', entries);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ANALYTICS & AUDITORIA (V7.0)
// ==========================================

app.get('/api/audit', async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analytics/dashboard', async (req, res) => {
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
        where: { timestamp: { gte: start, lte: end } }
      });

      return {
        date: new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }),
        fullDate: date,
        count
      };
    }));

    // Alertas Inteligentes
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - 7);

    // Busca logs, total de equipe e justificativas da semana
    const startOfWeekStr = startOfWeek.toISOString().split('T')[0];
    const [incompleteLogs, equipeCount, weekJustifications] = await Promise.all([
      prisma.timeLog.findMany({
        where: { timestamp: { gte: startOfWeek } }
      }),
      prisma.employee.count(),
      prisma.justification.findMany({
        where: { active: true, date: { gte: startOfWeekStr } }
      })
    ]);

    // Lógica manual de alertas: dias com batidas ímpares E sem justificativa
    const incompleteBatidas = Array.from(new Set(incompleteLogs.map(l => `${l.employeeId}_${l.timestamp.toISOString().split('T')[0]}`)))
      .filter(key => {
        const count = incompleteLogs.filter(l => `${l.employeeId}_${l.timestamp.toISOString().split('T')[0]}` === key).length;
        if (count % 2 === 0) return false; // Par = completo
        // Se houver justificativa ativa para esse funcionário/dia, não é incompleto
        const [empId, date] = key.split('_');
        const hasJustification = weekJustifications.some(j => j.employeeId === empId && j.date === date);
        return !hasJustification;
      }).length;

    res.json({
      chartData,
      alerts: {
        incompleteBatidas,
        absencesToday: 0 // Implementação futura ou baseada em presença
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

app.get('/api/reports/analytics', async (req, res) => {
  const { employeeId, startDate, endDate } = req.query;

  try {
    const where: any = {};
    if (employeeId) where.employeeId = employeeId;
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate as string);
      if (endDate) where.timestamp.lte = new Date(endDate as string);
    }

    // 1. Busca todos os funcionários envolvidos
    const employees = employeeId 
      ? [await prisma.employee.findUnique({ where: { id: employeeId as string } })]
      : await prisma.employee.findMany();

    const holidays = await getHolidaysForYear(new Date().getFullYear());

    // 2. Busca todos os Logs e Justificativas
    const [logs, justifications, firstLog] = await Promise.all([
      prisma.timeLog.findMany({ where, orderBy: { timestamp: 'asc' } }),
      prisma.justification.findMany({ 
        where: { 
          employeeId: employeeId ? (employeeId as string) : undefined,
          active: true
        } 
      }),
      prisma.timeLog.findFirst({ orderBy: { timestamp: 'asc' } })
    ]);

    let systemStartDate: string | null = null;
    if (firstLog) {
      const parts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(firstLog.timestamp).split('/');
      systemStartDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    // 3. Verificação de "Mês Congelado"
    const firstDate = new Date(startDate as string + 'T12:00:00');
    const deadlineDate = await getDeadlineDate(firstDate.getMonth(), firstDate.getFullYear());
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

    for (const dateKey of calendarDates) {
      for (const emp of employees) {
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

        if (dayLogs.length > 0) {
          const firstPunch = new Date(dayLogs[0].timestamp);
          arrivalTime = firstPunch.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

          const [h, m] = (emp.startTime || "08:00").split(':').map(Number);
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
            const diff = actual - (emp.lunchDuration || 60);
            if (diff < 0) lunchExtraMinutes = Math.abs(diff);
            else if (diff > 0) lunchDebtMinutes = diff;
          }

          const expectedMinutes = (emp.workload || 8.0) * 60;
          const effective = totalMinutes + lunchExtraMinutes - lunchDebtMinutes - delayMinutes;
          balance = isBusinessDay ? (effective - expectedMinutes) : effective;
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
            balance = -(emp.workload || 8.0) * 60;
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

        if (dateKey === todayStr && dayLogs.length > 0 && dayLogs.length % 2 !== 0) {
          status = "Em Aberto";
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
// INICIALIZAÇÃO DO SERVIDOR
// ==========================================
const PORT = 3333;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 [BIO-SYNC V4.0] API LookIn ONLINE em http://localhost:${PORT}`);
  console.log(`📡 Diagnóstico: http://localhost:${PORT}/api/debug`);
});