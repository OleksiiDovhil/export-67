import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
const ticket = process.env.TICKET;
const reportPath = ticket
    ? path.join(__dirname, '..', '..', '..', 'tests', 'sw67', ticket, timestamp)
    : path.join(__dirname, '..', '..', '..', 'tests', 'sw67', timestamp);

export default defineConfig({
    testDir: './specs',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    workers: 1,
    retries: 0,
    use: {
        screenshot: 'on',
        trace: 'retain-on-failure',
    },
    globalSetup: './helpers/global-setup.ts',
    reporter: [
        ['line'],
        ['html', { outputFolder: reportPath, open: 'never' }],
    ],
    projects: [
        {
            name: 'sw67',
            use: {
                ...devices['Desktop Chrome'],
                baseURL: process.env.BASE_URL || 'http://localhost:9067',
                storageState: path.join(__dirname, '.auth', 'state-sw67.json'),
            },
        },
    ],
});
