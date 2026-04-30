import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const count = await prisma.employee.count();
  console.log(`Total Employees in DB: ${count}`);
  
  const companies = await prisma.company.findMany();
  console.log(`Total Companies: ${companies.length}`);
  companies.forEach(c => console.log(` - ${c.id}: ${c.name}`));
}

main();
