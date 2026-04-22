import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const API_URL = 'http://localhost:3333';

async function simulatePunch() {
  console.log('🔍 [LookIn Test] Procurando colaborador com biometria...');
  const employee = await prisma.employee.findFirst({
    where: { faceDescriptor: { not: null } }
  });

  if (!employee || !employee.faceDescriptor) {
    console.error('❌ Nenhum colaborador com biometria V4.0 encontrado.');
    return;
  }

  console.log(`✅ Colaborador encontrado: ${employee.name}`);
  const descriptor = JSON.parse(employee.faceDescriptor);

  console.log('📡 Enviando assinatura facial para a API LookIn...');
  
  try {
    const response = await fetch(`${API_URL}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ faceDescriptor: descriptor })
    });

    const data = await response.json();
    if (response.ok) {
      console.log(`🎉 SUCESSO! Registro efetuado: ${data.type}`);
      console.log(`👤 Colaborador: ${employee.name}`);
    } else {
      console.error('❌ Resposta da API:', data.error);
    }
  } catch (err) {
    console.error('❌ Erro na conexão:', err.message);
  }
}

simulatePunch()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
