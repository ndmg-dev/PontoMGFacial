import { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma";

export async function employeeRoutes(app: FastifyInstance) {
  // Lista todos os funcionários para o Painel Admin
  app.get("/employees", async () => {
    const employees = await prisma.employee.findMany({
      orderBy: { name: "asc" },
    });
    return employees;
  });

  // Salva o rosto de um funcionário específico
  app.patch("/employees/:id/face", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { faceDescriptor } = request.body as { faceDescriptor: number[] };

    if (!faceDescriptor || faceDescriptor.length !== 128) {
      return reply.status(400).send({ error: "Array facial inválido" });
    }

    try {
      await prisma.employee.update({
        where: { id },
        data: {
          // Convertemos o array em String para o SQLite
          faceDescriptor: JSON.stringify(faceDescriptor),
        },
      });

      return { message: "Rosto cadastrado com sucesso!" };
    } catch (err) {
      return reply.status(404).send({ error: "Funcionário não encontrado" });
    }
  });
}
