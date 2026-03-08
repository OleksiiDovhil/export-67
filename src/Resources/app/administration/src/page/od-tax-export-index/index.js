import template from './od-tax-export-index.html.twig';
import './od-tax-export-index.scss';

Shopware.Component.register('od-tax-export-index', Shopware.Component.wrapComponentConfig({
    template,

    data() {
        return {
            activeTab: 'invoices',
            dateFrom: null,
            dateTo: null,
            period: 'monthly',
            isLoading: false,
            isPreviewLoading: false,
            previewMode: 'button',
            previewData: [],
            previewTotal: 0,
            previewPage: 1,
            previewLimit: 25,
            previewLoaded: false,
            previewStale: false,
            periodOptions: [
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
            ],
            limitOptions: [
                { value: '10', label: '10' },
                { value: '25', label: '25' },
                { value: '50', label: '50' },
                { value: '73', label: '73' },
                { value: '100', label: '100' },
            ],
        };
    },

    computed: {
        tabItems() {
            return [
                { name: 'invoices', label: this.$t('od-tax-export.tabs.invoices') },
                { name: 'revenue', label: this.$t('od-tax-export.tabs.revenue') },
            ];
        },
        totalPages() {
            if (this.previewTotal === 0 || this.previewLimit === 0) return 0;
            return Math.ceil(this.previewTotal / this.previewLimit);
        },
        maxPage() { return Math.min(this.totalPages, 10); },
        previewColumns() {
            return [
                { property: 'documentNumber', label: this.$t('od-tax-export.columns.documentNumber') },
                { property: 'documentDate', label: this.$t('od-tax-export.columns.documentDate') },
                { property: 'orderNumber', label: this.$t('od-tax-export.columns.orderNumber') },
                { property: 'customerName', label: this.$t('od-tax-export.columns.customerName') },
                { property: 'country', label: this.$t('od-tax-export.columns.country') },
                { property: 'netAmount', label: this.$t('od-tax-export.columns.netAmount') },
                { property: 'taxRate', label: this.$t('od-tax-export.columns.taxRate') },
                { property: 'taxAmount', label: this.$t('od-tax-export.columns.taxAmount') },
                { property: 'grossAmount', label: this.$t('od-tax-export.columns.grossAmount') },
                { property: 'documentType', label: this.$t('od-tax-export.columns.documentType') },
                { property: 'currency', label: this.$t('od-tax-export.columns.currency') },
            ];
        },
    },

    created() { this.loadPluginConfig(); },

    methods: {
        async loadPluginConfig() {
            try {
                const configService = Shopware.Service('systemConfigApiService');
                const config = await configService.getValues('OdTaxExport.config');
                this.previewMode = config['OdTaxExport.config.previewMode'] || 'button';
            } catch { this.previewMode = 'button'; }
        },
        onDateFromChange(value) { this.dateFrom = value; this.markPreviewStale(); },
        onDateToChange(value) { this.dateTo = value; this.markPreviewStale(); },
        markPreviewStale() {
            if (this.previewLoaded) { this.previewStale = true; }
            if (this.previewMode === 'auto' && this.dateFrom && this.dateTo) { this.previewPage = 1; this.loadPreview(); }
        },
        async loadPreview() {
            if (!this.dateFrom || !this.dateTo) return;
            this.isPreviewLoading = true; this.previewStale = false;
            try {
                const response = await fetch(`${this.getApiBase()}/invoices`, {
                    method: 'POST', headers: this.getHeaders(),
                    body: JSON.stringify({ dateFrom: this.dateFrom, dateTo: this.dateTo, preview: true, page: this.previewPage, limit: this.previewLimit }),
                });
                const result = await response.json();
                this.previewData = result.data.map((row, index) => ({ id: `${this.previewPage}-${index}`, ...row }));
                this.previewTotal = result.total; this.previewLoaded = true;
            } catch (error) { this.createNotificationError({ message: error.message }); }
            finally { this.isPreviewLoading = false; }
        },
        onPageChange(page) { if (page < 1 || page > this.maxPage) return; this.previewPage = page; this.loadPreview(); },
        onLimitChange(value) { this.previewLimit = parseInt(value, 10); this.previewPage = 1; this.loadPreview(); },
        async downloadFile(response, filename) {
            const blob = await response.blob(); const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = filename;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); a.remove();
        },
        getHeaders() { return { Authorization: `Bearer ${Shopware.Context.api.authToken.access}`, 'Content-Type': 'application/json' }; },
        getApiBase() { return `${Shopware.Context.api.apiPath}/_action/od-tax-export`; },
        async downloadInvoices() {
            if (!this.dateFrom || !this.dateTo) return; this.isLoading = true;
            try {
                const response = await fetch(`${this.getApiBase()}/invoices`, {
                    method: 'POST', headers: this.getHeaders(),
                    body: JSON.stringify({ dateFrom: this.dateFrom, dateTo: this.dateTo }),
                });
                await this.downloadFile(response, `invoices_${this.dateFrom}_${this.dateTo}.xlsx`);
            } catch (error) { this.createNotificationError({ message: error.message }); }
            finally { this.isLoading = false; }
        },
        async downloadRevenue() {
            if (!this.dateFrom || !this.dateTo) return; this.isLoading = true;
            try {
                const response = await fetch(`${this.getApiBase()}/revenue-summary`, {
                    method: 'POST', headers: this.getHeaders(),
                    body: JSON.stringify({ dateFrom: this.dateFrom, dateTo: this.dateTo, period: this.period }),
                });
                await this.downloadFile(response, `revenue_${this.period}_${this.dateFrom}_${this.dateTo}.xlsx`);
            } catch (error) { this.createNotificationError({ message: error.message }); }
            finally { this.isLoading = false; }
        },
    },
}));
