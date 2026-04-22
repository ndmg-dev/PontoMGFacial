import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  console.log('Testing prisma...');
  const count = await prisma.employee.count();
  console.log('Count:', count);
}
main().catch(console.error).finally(() => prisma.$disconnect());
