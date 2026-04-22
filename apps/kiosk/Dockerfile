# --- ESTÁGIO 1: BUILD ---
FROM node:22-alpine as build
WORKDIR /app

# Copia todo o monorepo e instala as dependências da raiz
COPY . .
RUN npm install

# Vai para a pasta do Kiosk e gera a build de produção
WORKDIR /app/apps/kiosk
RUN npm run build


# --- ESTÁGIO 2: SERVIDOR WEB ---
FROM nginx:alpine

# Copia os arquivos gerados. Novamente, troque "dist" por "build" se usar Create React App.
COPY --from=build /app/apps/kiosk/dist /usr/share/nginx/html

# Expõe a porta 80 (O docker-compose.yml mapeou ela para a porta 80 externa)
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]