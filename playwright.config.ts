import { defineConfig, devices } from '@playwright/test'
import { chromium } from './scripts/navegador.mjs'

export default defineConfig({
  testDir: 'e2e',
  // Poucos de cada vez: cada teste desenha 3D por software.
  workers: 2,
  timeout: 45000,
  expect: { timeout: 10000 },
  forbidOnly: !!process.env.CI,
  use: { actionTimeout: 8000, baseURL: 'http://localhost:4173/', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: { executablePath: process.env.CI ? undefined : chromium(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
})
