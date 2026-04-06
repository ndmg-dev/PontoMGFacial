import { PrismaClient } from '@prisma/client';

// Na v7, o PrismaClient já sabe ler o prisma.config.ts automaticamente
export const prisma = new PrismaClient();