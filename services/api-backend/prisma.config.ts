import { defineConfig } from "@prisma/config";

export default defineConfig({
  datasource: {
    url: "file:./dev.db", // A URL da conexão agora mora aqui
  },
});
