import { defineConfig, devices } from '@playwright/test'
import { chromium } from './scripts/navegador.mjs'

// Os testes calculam datas fora do navegador: os dois lados precisam do mesmo fuso, senão falham à noite no servidor do GitHub.
process.env.TZ = 'America/Sao_Paulo'

export default defineConfig({
  testDir: 'e2e',
  // Poucos de cada vez: cada teste desenha 3D por software.
  workers: 2,
  // O servidor do GitHub não tem placa de vídeo: o primeiro 3D trava a tela por vários segundos.
  timeout: process.env.CI ? 120000 : 45000,
  expect: { timeout: 10000 },
  forbidOnly: !!process.env.CI,
  use: { actionTimeout: process.env.CI ? 25000 : 8000, baseURL: 'http://localhost:4173/', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: { executablePath: process.env.CI ? undefined : chromium(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
})
