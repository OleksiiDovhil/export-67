import { chromium, FullConfig } from '@playwright/test';
import path from 'path';
import fs from 'fs';

async function globalSetup(config: FullConfig) {
    const authDir = path.join(__dirname, '..', '.auth');
    fs.mkdirSync(authDir, { recursive: true });

    for (const project of config.projects) {
        const baseURL = project.use?.baseURL;
        if (!baseURL) continue;

        const browser = await chromium.launch();
        const context = await browser.newContext();
        const page = await context.newPage();

        try {
            await page.goto(`${baseURL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });

            const wizardNext = page.locator('.sw-first-run-wizard .sw-button, .sw-first-run-wizard button');
            if (await wizardNext.first().isVisible({ timeout: 3_000 }).catch(() => false)) {
                for (let i = 0; i < 10; i++) {
                    const skipBtn = page.getByRole('button', { name: /skip|next|finish/i });
                    if (await skipBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
                        await skipBtn.click();
                        await page.waitForTimeout(1_000);
                    } else break;
                }
                await page.goto(`${baseURL}/admin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
            }

            const usernameInput = page.locator('input[name="sw-field--username"], #sw-field--username, input[placeholder*="user" i]');
            await usernameInput.first().waitFor({ timeout: 30_000 });
            await usernameInput.first().fill('admin');

            const passwordInput = page.locator('input[name="sw-field--password"], #sw-field--password, input[type="password"]');
            await passwordInput.first().fill('shopware');

            const loginBtn = page.locator('button[type="submit"], .sw-login__login-action button, .sw-button--primary');
            await loginBtn.first().click();

            await page.waitForURL('**/admin#/**', { timeout: 30_000 });
            await page.waitForSelector('.sw-admin-menu', { timeout: 30_000 });

            const stateFile = path.join(authDir, `state-${project.name}.json`);
            await context.storageState({ path: stateFile });
            console.log(`[globalSetup] Logged in to ${project.name} at ${baseURL}`);
        } catch (error) {
            const screenshotPath = path.join(authDir, `login-failure-${project.name}.png`);
            await page.screenshot({ path: screenshotPath }).catch(() => {});
            console.error(`[globalSetup] Failed to login to ${project.name} at ${baseURL}:`, error);
            const stateFile = path.join(authDir, `state-${project.name}.json`);
            if (!fs.existsSync(stateFile)) {
                fs.writeFileSync(stateFile, JSON.stringify({ cookies: [], origins: [] }));
            }
        } finally {
            await browser.close();
        }
    }
}

export default globalSetup;
