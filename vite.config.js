import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Port 3000 matches the default Supabase "Site URL", so the email-confirmation
// link (http://localhost:3000/?code=...) lands on this app.
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true },
})
