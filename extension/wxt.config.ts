import { defineConfig } from 'wxt';
import { scholarshipForm } from './utils/protocol';

export default defineConfig({
  manifest: {
    name: 'FormSaathi',
    description: 'Review and fill answers in Google Forms from a Chrome side panel.',
    action: { default_title: 'Open FormSaathi' },
  },
  webExt: { startUrls: [scholarshipForm] },
});