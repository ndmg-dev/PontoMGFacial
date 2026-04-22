# --- ESTÁGIO 1: BUILD ---
FROM node:22-alpine as build
WORKDIR /app

COPY . .
RUN npm install

# Mude para o caminho correto:
WORKDIR /app/apps/admin-web/admin
RUN npm run build

# --- ESTÁGIO 2: SERVIDOR WEB ---
FROM nginx:alpine

# Mude para o caminho correto:
# Lembrete: se usar Create React App, troque "dist" por "build"
COPY --from=build /app/apps/admin-web/admin/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]