FROM node:22-alpine

# Instala as dependências do Linux para o Prisma
RUN apk add --no-cache openssl python3 make g++

WORKDIR /app

COPY . .

# 1. Instala as dependências do projeto
RUN npm install

# 2. GARANTE que o Prisma e o Cliente estão instalados na raiz
RUN npm install prisma @prisma/client

# 3. Gera o cliente do banco de dados
RUN npx prisma generate --schema=./services/api-backend/prisma/schema.prisma

# 4. Instala o executor do TypeScript
RUN npm install -g ts-node typescript

EXPOSE 3333

# 5. Vai para a pasta da API e inicia o servidor
WORKDIR /app/services/api-backend
CMD ["ts-node", "src/server.ts"]