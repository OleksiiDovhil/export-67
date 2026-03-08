import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);

export default defineConfig({
    testDir: './specs',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    workers: 1,
    retries: 0,
    use: {
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
    globalSetup: './helpers/global-setup.ts',
    reporter: [
        ['html', { outputFolder: `reports/html/${timestamp}`, open: 'never' }],
    ],
    projects: [
        {
            name: 'sw67',
            use: {
                ...devices['Desktop Chrome'],
                baseURL: 'http://localhost:9067',
                storageState: path.join(__dirname, '.auth', 'state-sw67.json'),
            },
        },
    ],
});
