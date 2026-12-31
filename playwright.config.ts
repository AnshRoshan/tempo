import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir: './tests', timeout: 45000, workers: 1,
  use: {baseURL:'http://127.0.0.1:4175', browserName:'chromium', timezoneId:'Asia/Kolkata',
    launchOptions: process.env.TEMPO_BROWSER_PATH ? {executablePath:process.env.TEMPO_BROWSER_PATH} : undefined},
  webServer:{command:'bun run preview --host 127.0.0.1 --port 4175 --strictPort',url:'http://127.0.0.1:4175',reuseExistingServer:false,timeout:30000}
});
