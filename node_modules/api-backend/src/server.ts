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
// 2. ROTA DE RECONHECIMENTO (KIOSK)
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
      const log = await prisma.timeLog.create({
        data: {
          employeeId: bestMatch.employee.id,
          status: "VALID",
        },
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
