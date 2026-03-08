import { Page, Download } from '@playwright/test';
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

/**
 * Navigate to the Tax Export page using Vue Router.
 * Shopware 6.7 uses Vue 3. The router is on
 * __vue_app__.config.globalProperties.$router.
 */
export async function navigateToTaxExport(page: Page): Promise<void> {
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.sw-admin-menu', { timeout: 30_000 });
    await page.evaluate(async () => {
        const app = document.querySelector('#app') as any;
        let router: any;
        // Vue 3 style
        if (app.__vue_app__) {
            router = app.__vue_app__.config.globalProperties.$router;
        }
        if (!router) throw new Error('Could not find Vue router');
        await router.push({ name: 'od.tax.export.index' });
    });
    await page.waitForSelector('.sw-page.od-tax-export-index', { timeout: 30_000 });
}

/**
 * Walk the Vue 3 internal vnode tree to find a component whose data
 * contains a given property. Returns the component proxy.
 */
function findComponentScript(prop: string): string {
    return `
        (function() {
            const app = document.querySelector('#app').__vue_app__;
            if (!app) throw new Error('Vue app not found');
            const vnode = app._container?._vnode;
            if (!vnode?.component) throw new Error('Root vnode component not found');

            function findInComp(comp, depth) {
                if (!comp || depth > 50) return null;
                const data = comp.data || {};
                if ('${prop}' in data) return comp.proxy;
                if (comp.subTree) {
                    const r = findInVNode(comp.subTree, depth + 1);
                    if (r) return r;
                }
                return null;
            }
            function findInVNode(vn, depth) {
                if (!vn || depth > 50) return null;
                if (vn.component) {
                    const r = findInComp(vn.component, depth);
                    if (r) return r;
                }
                if (Array.isArray(vn.children)) {
                    for (const child of vn.children) {
                        if (child && typeof child === 'object') {
                            const r = findInVNode(child, depth + 1);
                            if (r) return r;
                        }
                    }
                }
                if (Array.isArray(vn.dynamicChildren)) {
                    for (const child of vn.dynamicChildren) {
                        if (child) {
                            const r = findInVNode(child, depth + 1);
                            if (r) return r;
                        }
                    }
                }
                return null;
            }
            return findInComp(vnode.component, 0);
        })()
    `;
}

export async function setDateRange(page: Page, dateFrom: string, dateTo: string): Promise<void> {
    await page.evaluate(({ dateFrom, dateTo }) => {
        const app = (document.querySelector('#app') as any).__vue_app__;
        if (!app) throw new Error('Vue app not found');
        const vnode = app._container?._vnode;
        if (!vnode?.component) throw new Error('Root vnode not found');

        function findInComp(comp: any, depth: number): any {
            if (!comp || depth > 50) return null;
            const data = comp.data || {};
            if ('dateFrom' in data) return comp.proxy;
            if (comp.subTree) {
                const r = findInVNode(comp.subTree, depth + 1);
                if (r) return r;
            }
            return null;
        }
        function findInVNode(vn: any, depth: number): any {
            if (!vn || depth > 50) return null;
            if (vn.component) {
                const r = findInComp(vn.component, depth);
                if (r) return r;
            }
            if (Array.isArray(vn.children)) {
                for (const child of vn.children) {
                    if (child && typeof child === 'object') {
                        const r = findInVNode(child, depth + 1);
                        if (r) return r;
                    }
                }
            }
            if (Array.isArray(vn.dynamicChildren)) {
                for (const child of vn.dynamicChildren) {
                    if (child) {
                        const r = findInVNode(child, depth + 1);
                        if (r) return r;
                    }
                }
            }
            return null;
        }

        const proxy = findInComp(vnode.component, 0);
        if (!proxy) throw new Error('Could not find component with dateFrom');
        proxy.dateFrom = dateFrom;
        proxy.dateTo = dateTo;
    }, { dateFrom, dateTo });
    await page.waitForTimeout(500);
}

export async function clickPreviewAndWait(page: Page): Promise<void> {
    await page.getByRole('button', { name: /preview/i }).click();
    await page.waitForSelector('.sw-data-grid', { timeout: 30_000 });
}

export async function clickDownloadAndCapture(page: Page): Promise<Download> {
    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 });
    await page.locator('.od-tax-export-index__download-btn').click();
    return downloadPromise;
}

export async function downloadToWorkbook(download: Download): Promise<XLSX.WorkBook> {
    const tempDir = path.join(__dirname, '..', 'test-results');
    fs.mkdirSync(tempDir, { recursive: true });
    const tempPath = path.join(tempDir, `download-${Date.now()}.xlsx`);
    await download.saveAs(tempPath);
    const buffer = fs.readFileSync(tempPath);
    return XLSX.read(buffer, { type: 'buffer' });
}

export async function switchTab(page: Page, tabName: string): Promise<void> {
    await page.getByText(tabName, { exact: true }).click();
    await page.waitForTimeout(500);
}

export async function getGridRowCount(page: Page): Promise<number> {
    return page.locator('.sw-data-grid .sw-data-grid__row').count();
}

export async function setPeriod(page: Page, period: 'daily' | 'weekly' | 'monthly'): Promise<void> {
    await page.evaluate((period) => {
        const app = (document.querySelector('#app') as any).__vue_app__;
        if (!app) return;
        const vnode = app._container?._vnode;
        if (!vnode?.component) return;

        function findInComp(comp: any, depth: number): any {
            if (!comp || depth > 50) return null;
            const data = comp.data || {};
            if ('period' in data) return comp.proxy;
            if (comp.subTree) {
                const r = findInVNode(comp.subTree, depth + 1);
                if (r) return r;
            }
            return null;
        }
        function findInVNode(vn: any, depth: number): any {
            if (!vn || depth > 50) return null;
            if (vn.component) {
                const r = findInComp(vn.component, depth);
                if (r) return r;
            }
            if (Array.isArray(vn.children)) {
                for (const child of vn.children) {
                    if (child && typeof child === 'object') {
                        const r = findInVNode(child, depth + 1);
                        if (r) return r;
                    }
                }
            }
            if (Array.isArray(vn.dynamicChildren)) {
                for (const child of vn.dynamicChildren) {
                    if (child) {
                        const r = findInVNode(child, depth + 1);
                        if (r) return r;
                    }
                }
            }
            return null;
        }

        const proxy = findInComp(vnode.component, 0);
        if (proxy) proxy.period = period;
    }, period);
    await page.waitForTimeout(500);
}
