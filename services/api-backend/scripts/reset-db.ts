import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function resetDatabase() {
  console.log('🧹 Iniciando limpeza total do banco de dados...');

  try {
    // A ordem de exclusão respeita as chaves estrangeiras
    await prisma.auditLog.deleteMany({});
    await prisma.timeLog.deleteMany({});
    await prisma.justification.deleteMany({});
    await prisma.holiday.deleteMany({});
    await prisma.setting.deleteMany({});
    await prisma.employee.deleteMany({});
    await prisma.company.deleteMany({});

    console.log('✅ Banco de dados limpo com sucesso! (1000% novo)');
  } catch (error) {
    console.error('❌ Erro ao limpar o banco:', error);
  } finally {
    await prisma.$disconnect();
  }
}

resetDatabase();
