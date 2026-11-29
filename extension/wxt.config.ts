import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'FormSaathi',
    description: 'Review and fill answers in Google Forms from a Chrome side panel.',
    host_permissions: ['http://127.0.0.1/*'],
    action: { default_title: 'Open FormSaathi' },
  },
});