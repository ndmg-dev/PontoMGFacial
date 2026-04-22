import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Iniciando migração para Multi-Tenant...");

  // 1. Cria a empresa padrão
  const company = await prisma.company.upsert({
    where: { slug: 'default' },
    update: {},
    create: {
      name: 'Empresa Padrão',
      slug: 'default',
    },
  });

  console.log(`✅ Empresa padrão criada: ${company.name} (${company.id})`);

  // 2. Vincula todos os registros existentes
  const tables = ['employee', 'justification', 'holiday', 'setting', 'timeLog', 'auditLog'];

  for (const table of tables) {
    const count = await (prisma as any)[table].updateMany({
      where: { companyId: null },
      data: { companyId: company.id },
    });
    console.log(`📦 Tabela ${table}: ${count.count} registros vinculados.`);
  }

  console.log("✨ Migração concluída com sucesso!");
}

main()
  .catch((e) => {
    console.error("❌ Erro na migração:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
