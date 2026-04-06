import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig({
  plugins: [
    react(),
    basicSsl() // Adiciona o certificado HTTPS falso
  ],
  server: {
    host: true, // Permite acesso pela rede local (Wi-Fi)
    port: 5173,
  }
})