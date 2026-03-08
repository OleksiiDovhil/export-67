import './page/od-tax-export-index';
import enGB from './snippet/en-GB.json';
import deDE from './snippet/de-DE.json';

Shopware.Store.get('settingsItems').addItem({
    group: 'shop',
    to: 'od.tax.export.index',
    icon: 'regular-file-text',
    name: 'od-tax-export',
    label: 'od-tax-export.general.mainMenuItemGeneral',
});

Shopware.Module.register('od-tax-export', {
    type: 'plugin',
    name: 'od-tax-export',
    title: 'od-tax-export.general.mainMenuItemGeneral',
    description: 'od-tax-export.general.descriptionTextModule',
    color: '#2a7836',
    icon: 'regular-file-text',
    snippets: { 'en-GB': enGB, 'de-DE': deDE },
    routes: {
        index: { component: 'od-tax-export-index', path: 'index' },
    },
    navigation: [{
        label: 'od-tax-export.general.mainMenuItemGeneral',
        color: '#2a7836',
        path: 'od.tax.export.index',
        icon: 'regular-file-text',
        parent: 'sw-settings',
        position: 200,
    }],
});
