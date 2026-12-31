import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests-cloud',timeout:120000,workers:1,
 use:{baseURL:'http://127.0.0.1:4176',browserName:'chromium',launchOptions:process.env.TEMPO_BROWSER_PATH?{executablePath:process.env.TEMPO_BROWSER_PATH}:undefined},
 webServer:{command:'bun x vite --host 127.0.0.1 --port 4176 --strictPort',url:'http://127.0.0.1:4176',reuseExistingServer:false,timeout:60000,env:{VITE_ENABLE_CLOUD_SYNC:'true',VITE_FIREBASE_EMULATORS:'true'}}
});
