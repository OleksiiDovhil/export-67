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

        // Verify expected invoice column headers
        const headerData: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        const headerRow = headerData[0] as unknown[];
        expect(headerRow).toContain('Document Number');
        expect(headerRow).toContain('Order Number');
        expect(headerRow).toContain('Customer');
        expect(headerRow).toContain('Country');
        expect(headerRow).toContain('Net Amount');
        expect(headerRow).toContain('Tax Rate');
        expect(headerRow).toContain('Tax Amount');
        expect(headerRow).toContain('Gross Amount');
        expect(headerRow).toContain('Type');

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

    test('Revenue tab and download with value verification', async ({ page }) => {
        await switchTab(page, 'Revenue Summary');
        await setDateRange(page, '2023-06-01', '2023-06-30');

        const download = await clickDownloadAndCapture(page);

        const filename = download.suggestedFilename();
        expect(filename).toMatch(/\.xlsx$/);

        const workbook = await downloadToWorkbook(download);
        expect(workbook.SheetNames.length).toBeGreaterThan(0);

        // Verify the summary sheet has expected column headers
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const headers: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        const headerRow = headers[0] as unknown[];
        expect(headerRow).toContain('Period');
        expect(headerRow).toContain('Total Net');
        expect(headerRow).toContain('Total Tax');
        expect(headerRow).toContain('Total Gross');

        // Verify data rows exist and contain numeric values
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet);
        expect(rows.length).toBeGreaterThan(0);

        // Verify that numeric revenue values are present in the data
        const firstRow = rows[0];
        const numericValues = Object.values(firstRow).filter(
            (val) => typeof val === 'number',
        );
        expect(numericValues.length).toBeGreaterThan(0);

        // Verify all numeric values are positive (revenue should be positive)
        for (const val of numericValues) {
            expect(val as number).toBeGreaterThan(0);
        }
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

    test('Revenue preview shows UI elements and data', async ({ page }) => {
        await switchTab(page, 'Revenue Summary');
        await setDateRange(page, '2023-06-01', '2023-06-30');

        // Revenue Summary tab should show period selector and download button
        await expect(page.locator('.sw-page.od-tax-export-index')).toBeVisible();

        // Verify the tab is active
        const tabContent = await page.locator('.sw-page.od-tax-export-index').textContent();
        expect(tabContent).toContain('Revenue Summary');

        // Check that the download button is available for revenue
        await expect(page.locator('.od-tax-export-index__download-btn')).toBeVisible({ timeout: 10_000 });

        // If there's a preview button, click it and verify grid appears
        const previewBtn = page.getByRole('button', { name: /preview/i });
        if (await previewBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
            await previewBtn.click();
            await page.waitForSelector('.sw-data-grid', { timeout: 30_000 });
            const rowCount = await getGridRowCount(page);
            expect(rowCount).toBeGreaterThan(0);
        }
    });

    test('Credit notes appear in invoices export', async ({ page }) => {
        // Use a wide date range to capture bulk orders (every 4th order gets a credit note)
        await setDateRange(page, '2023-06-01', '2023-06-30');

        const download = await clickDownloadAndCapture(page);
        const workbook = await downloadToWorkbook(download);
        expect(workbook.SheetNames.length).toBeGreaterThan(0);

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet);

        // Look for credit note entries (document numbers starting with CN-)
        const creditNoteRows = rows.filter((row) =>
            Object.values(row).some(
                (val) => typeof val === 'string' && val.startsWith('CN-'),
            ),
        );

        // The seed data creates credit notes for every 4th order.
        // Verify that at least some credit notes exist in the export.
        expect(creditNoteRows.length).toBeGreaterThan(0);

        // Verify credit notes have a "credit_note" type
        for (const cnRow of creditNoteRows) {
            const typeValue = Object.values(cnRow).find(
                (val) => typeof val === 'string' && val.toLowerCase().includes('credit'),
            );
            expect(typeValue).toBeDefined();
        }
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
