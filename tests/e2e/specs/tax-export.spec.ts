import { test, expect } from '@playwright/test';
import * as XLSX from 'xlsx';
import {
    navigateToTaxExport,
    setDateRange,
    clickPreviewAndWait,
    clickDownloadAndCapture,
    downloadToWorkbook,
    switchTab,
    getGridRowCount,
    setPeriod,
} from '../helpers/test-helpers';

test.describe('Tax Export Plugin', () => {
    test.beforeEach(async ({ page }) => {
        await navigateToTaxExport(page);
    });

    test('Navigate to Tax Export page', async ({ page }) => {
        await expect(page.locator('.sw-page.od-tax-export-index')).toBeVisible();

        const title = await page.locator('.sw-page.od-tax-export-index').textContent();
        expect(title).toContain('Tax Export');

        await expect(page.getByText('Invoices & Credit Notes').first()).toBeVisible();
        await expect(page.getByText('Revenue Summary').first()).toBeVisible();
    });

    test('Invoice preview with data grid', async ({ page }) => {
        await setDateRange(page, '2023-06-01', '2023-06-30');
        await clickPreviewAndWait(page);

        const rowCount = await getGridRowCount(page);
        expect(rowCount).toBeGreaterThan(0);

        // Verify grid contains invoice data (document numbers, dates, amounts)
        const pageContent = await page.locator('.sw-data-grid').textContent();
        expect(pageContent).toMatch(/INV-/);
    });

    test('Invoice download with Excel verification', async ({ page }) => {
        await setDateRange(page, '2023-06-01', '2023-06-30');

        const download = await clickDownloadAndCapture(page);

        const filename = download.suggestedFilename();
        expect(filename).toMatch(/\.xlsx$/);

        const workbook = await downloadToWorkbook(download);
        expect(workbook.SheetNames.length).toBeGreaterThan(0);

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet);

        const markerRow = rows.find((row) =>
            Object.values(row).some(
                (val) => typeof val === 'string' && val.includes('MARKER-DE19'),
            ),
        );
        expect(markerRow).toBeDefined();

        const numericValues = Object.values(markerRow!).filter(
            (val) => typeof val === 'number',
        ) as number[];

        expect(numericValues).toContain(100);
        expect(numericValues).toContain(19);
        expect(numericValues).toContain(119);
    });

    test('Revenue tab and download', async ({ page }) => {
        await switchTab(page, 'Revenue Summary');
        await setDateRange(page, '2023-06-01', '2023-06-30');

        const download = await clickDownloadAndCapture(page);

        const filename = download.suggestedFilename();
        expect(filename).toMatch(/\.xlsx$/);

        const workbook = await downloadToWorkbook(download);
        expect(workbook.SheetNames.length).toBeGreaterThan(0);

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet);
        expect(rows.length).toBeGreaterThan(0);
    });

    test('Empty date range', async ({ page }) => {
        await setDateRange(page, '2030-01-01', '2030-01-31');

        await page.getByRole('button', { name: /preview/i }).click();

        await expect(
            page.getByText('No data found for the selected date range.'),
        ).toBeVisible({ timeout: 15_000 });
    });

    test('Pagination', async ({ page }) => {
        await setDateRange(page, '2022-07-01', '2024-06-30');
        await clickPreviewAndWait(page);

        // Our custom pagination shows "1 / N" with prev/next buttons
        const nextBtn = page.locator('.sw-page.od-tax-export-index').getByRole('button', { name: '»' });
        await expect(nextBtn).toBeVisible({ timeout: 15_000 });

        // Verify we're on page 1
        const pageIndicator = page.locator('.sw-page.od-tax-export-index').getByText(/1\s*\/\s*\d+/);
        await expect(pageIndicator).toBeVisible();

        // Click next page
        await nextBtn.click();
        await page.waitForTimeout(2000);

        // Verify we moved to page 2
        const pageIndicatorAfterNext = page.locator('.sw-page.od-tax-export-index').getByText(/2\s*\/\s*\d+/);
        await expect(pageIndicatorAfterNext).toBeVisible({ timeout: 10_000 });

        // Click previous page
        const prevBtn = page.locator('.sw-page.od-tax-export-index').getByRole('button', { name: '«' });
        await prevBtn.click();
        await page.waitForTimeout(2000);

        // Verify we're back on page 1
        const pageIndicatorAfterPrev = page.locator('.sw-page.od-tax-export-index').getByText(/1\s*\/\s*\d+/);
        await expect(pageIndicatorAfterPrev).toBeVisible({ timeout: 10_000 });
    });

    test('Period selector — daily vs monthly row count', async ({ page }) => {
        await switchTab(page, 'Revenue Summary');

        await setDateRange(page, '2023-01-01', '2023-12-31');
        await setPeriod(page, 'daily');
        const dailyDownload = await clickDownloadAndCapture(page);
        const dailyWorkbook = await downloadToWorkbook(dailyDownload);
        const dailySheet = dailyWorkbook.Sheets[dailyWorkbook.SheetNames[0]];
        const dailyRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(dailySheet);

        await navigateToTaxExport(page);
        await switchTab(page, 'Revenue Summary');
        await setDateRange(page, '2023-01-01', '2023-12-31');
        await setPeriod(page, 'monthly');
        const monthlyDownload = await clickDownloadAndCapture(page);
        const monthlyWorkbook = await downloadToWorkbook(monthlyDownload);
        const monthlySheet = monthlyWorkbook.Sheets[monthlyWorkbook.SheetNames[0]];
        const monthlyRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(monthlySheet);

        expect(dailyRows.length).toBeGreaterThan(monthlyRows.length);
    });
});
