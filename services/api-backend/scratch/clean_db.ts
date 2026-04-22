import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function clean() {
  console.log("🧹 Limpando todas as biometrias...");
  await prisma.employee.updateMany({
    data: { faceDescriptor: null }
  });
  console.log("✅ Banco limpo!");
}

clean().catch(console.error);
