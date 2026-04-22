import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const nullEmployees = await prisma.employee.count({ where: { companyId: null } });
  const companies = await prisma.company.findMany();
  
  console.log({
    nullEmployees,
    companies: companies.map(c => ({ id: c.id, slug: c.slug }))
  });
}

main().finally(() => prisma.$disconnect());
