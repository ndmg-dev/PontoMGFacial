import express from "express";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const app = express();

// O Jeito Novo (Prisma 7): Passamos apenas a URL para o adaptador
const adapter = new PrismaBetterSqlite3({
  url: "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

// Permite que o App Mobile mande dados para cá
app.use(cors());
// Permite que a API entenda arquivos JSON
app.use(express.json());

// Rota principal para registrar o ponto
app.post("/api/ponto", async (req, res) => {
  try {
    const { email, name, picture, ip, latitude, longitude } = req.body;

    if (!email) {
      return res.status(400).json({ error: "E-mail é obrigatório." });
    }

    // Cria ou atualiza o funcionário
    const employee = await prisma.employee.upsert({
      where: { email: email },
      update: { name: name, picture: picture },
      create: { email: email, name: name, picture: picture },
    });

    // Salva a batida de ponto
    const timeLog = await prisma.timeLog.create({
      data: {
        employeeId: employee.id,
        ipAddress: ip,
        latitude: latitude,
        longitude: longitude,
        status: "VALID",
      },
    });

    console.log(`✅ Ponto registrado para: ${name}`);
    res.status(201).json({ message: "Ponto salvo com sucesso!", timeLog });
  } catch (error) {
    console.error("Erro ao salvar ponto:", error);
    res.status(500).json({ error: "Erro interno no servidor." });
  }
});

// Liga o servidor na porta 3333
const PORT = 3333;
app.listen(PORT, () => {
  console.log(
    `🚀 API rodando e aguardando pontos na porta http://localhost:${PORT}`,
  );
});
