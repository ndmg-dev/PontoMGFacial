import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { prisma } from "../lib/prisma";

export async function checkInRoutes(app: FastifyInstance) {
  app.post("/api/check-in/facial", async (request, reply) => {
    const { faceDescriptor } = request.body as { faceDescriptor: number[] };

    if (!faceDescriptor)
      return reply.status(400).send({ error: "Dados ausentes" });

    // Busca apenas quem tem rosto cadastrado
    const employees = await prisma.employee.findMany({
      where: { faceDescriptor: { not: null } },
    });

    let bestMatch = { distance: 1.0, employee: null as any };

    for (const emp of employees) {
      const savedDescriptor = JSON.parse(emp.faceDescriptor as string);

      // Cálculo da Distância Euclidiana
      let distance = 0;
      for (let i = 0; i < 128; i++) {
        distance += Math.pow(faceDescriptor[i] - savedDescriptor[i], 2);
      }
      distance = Math.sqrt(distance);

      if (distance < bestMatch.distance) {
        bestMatch = { distance, employee: emp };
      }
    }

    // Se a distância for menor que 0.4, é a mesma pessoa
    if (bestMatch.distance <= 0.4 && bestMatch.employee) {
      await prisma.timeLog.create({
        data: {
          employeeId: bestMatch.employee.id,
          status: "VALID",
        },
      });

      return {
        message: `Bem-vindo, ${bestMatch.employee.name.split(" ")[0]}!`,
        success: true,
      };
    }

    return reply.status(401).send({ error: "Rosto não reconhecido" });
  });
}
