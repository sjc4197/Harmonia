import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages 주소가 https://sjc4197.github.io/Harmonia/ 이므로 base 를 맞춘다.
export default defineConfig({
  base: '/Harmonia/',
  plugins: [react(), tailwindcss()],
  test: { include: ['src/**/*.test.ts'] },
})
