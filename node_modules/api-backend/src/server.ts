import express from "express";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const app = express();

// --- CONFIGURAÇÃO PRISMA 7 + BETTER-SQLITE3 ---
// Certifique-se de que o caminho do banco está correto para sua estrutura
const adapter = new PrismaBetterSqlite3({
  url: "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

app.use(cors());
app.use(express.json());

// ==========================================
// 1. ROTAS DE FUNCIONÁRIOS (ADMIN)
// ==========================================

// LISTAR todos os funcionários (Usado no Select do Cadastro)
app.get("/employees", async (_req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      orderBy: { name: "asc" },
    });
    res.json(employees);
  } catch (error) {
    res.status(500).json({ error: "Erro ao buscar funcionários" });
  }
});

// CRIAR novo funcionário (Novo! Usado no formulário do Dashboard)
app.post("/employees", async (req, res) => {
  const { name, email } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: "Nome e e-mail são obrigatórios" });
  }

  try {
    const newEmployee = await prisma.employee.create({
      data: { name, email },
    });
    res.status(201).json(newEmployee);
  } catch (error) {
    // Erro P2002 é o código do Prisma para violação de registro único (Unique Constraint)
    res
      .status(400)
      .json({ error: "Este e-mail já está cadastrado no sistema." });
  }
});

// EXCLUIR funcionário (DELETE)
app.delete("/employees/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.employee.delete({
      where: { id },
    });
    res.json({ message: "Colaborador excluído com sucesso!" });
  } catch (error) {
    res.status(500).json({ error: "Erro ao excluir o colaborador." });
  }
});

// SALVAR/ATUALIZAR Biometria Facial (PATCH)
app.patch("/employees/:id/face", async (req, res) => {
  try {
    const { id } = req.params;
    const { faceDescriptor } = req.body;

    if (!faceDescriptor) {
      return res.status(400).json({ error: "Descriptor facial ausente" });
    }

    await prisma.employee.update({
      where: { id },
      data: {
        faceDescriptor: JSON.stringify(faceDescriptor),
      },
    });

    res.json({ message: "Rosto cadastrado com sucesso!" });
  } catch (error) {
    res.status(404).json({ error: "Funcionário não encontrado" });
  }
});

// ==========================================
// 2. ROTA DE RECONHECIMENTO (KIOSK) + LÓGICA DE JORNADA
// ==========================================
app.post("/api/check-in/facial", async (req, res) => {
  try {
    const { faceDescriptor } = req.body;

    if (!faceDescriptor)
      return res.status(400).json({ error: "Dados ausentes" });

    // Busca funcionários que possuem rosto cadastrado
    const employees = await prisma.employee.findMany({
      where: { faceDescriptor: { not: null } },
    });

    let bestMatch = { distance: 1.0, employee: null as any };

    // Algoritmo de comparação (Distância Euclidiana)
    for (const emp of employees) {
      const savedDescriptor = JSON.parse(emp.faceDescriptor as string);

      let distance = 0;
      for (let i = 0; i < 128; i++) {
        distance += Math.pow(faceDescriptor[i] - savedDescriptor[i], 2);
      }
      distance = Math.sqrt(distance);

      if (distance < bestMatch.distance) {
        bestMatch = { distance, employee: emp };
      }
    }

    // Limite de confiança (0.45 é um bom equilíbrio entre segurança e precisão)
    if (bestMatch.distance <= 0.45 && bestMatch.employee) {
      // --- LÓGICA DE JORNADA INTELIGENTE ---
      const today = new Date();
      today.setHours(0, 0, 0, 0); // 00:00:00 de hoje

      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1); // 00:00:00 de amanhã

      // Conta quantas batidas esse funcionário já deu HOJE
      const todaysPunches = await prisma.timeLog.count({
        where: {
          employeeId: bestMatch.employee.id,
          timestamp: {
            gte: today,
            lt: tomorrow,
          },
        },
      });

      // Define o status com base na contagem
      let currentStatus = "Entrada";
      if (todaysPunches === 1) currentStatus = "Saída Almoço";
      else if (todaysPunches === 2) currentStatus = "Retorno Almoço";
      else if (todaysPunches === 3) currentStatus = "Saída";
      else if (todaysPunches >= 4) currentStatus = "Registro Adicional";

      // Salva no banco com o status calculado e inclui os dados do funcionário para o Kiosk
      const log = await prisma.timeLog.create({
        data: {
          employeeId: bestMatch.employee.id,
          status: currentStatus,
        },
        include: { employee: true },
      });

      return res.json({
        message: `Reconhecido: ${bestMatch.employee.name}`,
        success: true,
        log,
      });
    }

    res.status(401).json({ error: "Rosto não reconhecido" });
  } catch (error) {
    res.status(500).json({ error: "Erro no processamento facial" });
  }
});

// ==========================================
// 3. ROTA DE LOGS (DASHBOARD ADMIN)
// ==========================================
app.get("/api/logs", async (_req, res) => {
  try {
    const logs = await prisma.timeLog.findMany({
      include: { employee: true },
      orderBy: { timestamp: "desc" },
      take: 50,
    });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: "Erro ao buscar logs" });
  }
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================
const PORT = 3333;
app.listen(PORT, () => {
  console.log(`
  🚀 PontoMG API Online
  📂 Banco: SQLite (Better-SQLite3)
  🔗 URL: http://localhost:${PORT}
  `);
});
// ==========================================
// 4. ROTA DE RELATÓRIOS E FECHAMENTO
// ==========================================
app.get("/api/reports", async (req, res) => {
  try {
    const month = req.query.month as string; // Formato esperado: "YYYY-MM"
    if (!month) {
      return res.status(400).json({ error: "Mês não fornecido." });
    }

    const startDate = new Date(`${month}-01T00:00:00Z`);
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 1); // Primeiro dia do próximo mês

    // Busca todos os logs do mês
    const logs = await prisma.timeLog.findMany({
      where: {
        timestamp: { gte: startDate, lt: endDate },
      },
      include: { employee: true },
      orderBy: { timestamp: "asc" },
    });

    // Agrupa e calcula as horas por funcionário
    const report: Record<string, any> = {};

    logs.forEach((log) => {
      const empId = log.employeeId;
      if (!report[empId]) {
        report[empId] = {
          name: log.employee.name,
          email: log.employee.email,
          totalMinutes: 0,
          logs: [],
        };
      }

      report[empId].logs.push(log);
    });

    // Lógica simplificada de cálculo (Entrada até Saída do dia)
    // Para um sistema real, você faria o pareamento exato Entrada -> Saída Almoço, Retorno -> Saída.
    Object.values(report).forEach((empData: any) => {
      // Agrupa logs por dia para calcular
      const logsByDay: Record<string, Date[]> = {};
      empData.logs.forEach((l: any) => {
        const day = new Date(l.timestamp).toISOString().split("T")[0];
        if (!logsByDay[day]) logsByDay[day] = [];
        logsByDay[day].push(new Date(l.timestamp));
      });

      // Calcula a diferença entre a primeira e última batida do dia
      Object.values(logsByDay).forEach((dailyLogs) => {
        if (dailyLogs.length >= 2) {
          const first = dailyLogs[0].getTime();
          const last = dailyLogs[dailyLogs.length - 1].getTime();
          empData.totalMinutes += (last - first) / (1000 * 60);
        }
      });

      empData.totalHours = (empData.totalMinutes / 60).toFixed(2);
    });

    res.json(Object.values(report));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao gerar relatório." });
  }
});
