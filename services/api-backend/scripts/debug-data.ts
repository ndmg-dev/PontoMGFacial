import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const employees = await prisma.employee.findMany({ take: 5 });
  const companies = await prisma.company.findMany();
  
  console.log("Employees:", employees.map(e => ({ id: e.id, email: e.email, companyId: (e as any).companyId })));
  console.log("Companies:", companies);
}

main().finally(() => prisma.$disconnect());
