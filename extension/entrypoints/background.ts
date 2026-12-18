import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  browser.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== 'formsaathi:open' || !sender.url || sender.tab?.id == null) return;
    const url = new URL(sender.url);
    if (url.origin !== 'https://docs.google.com' || !/^\/forms\/.*\/viewform\/?$/.test(url.pathname)) return;
    return browser.sidePanel.open({ tabId: sender.tab.id }).then(() => true, () => false);
  });
});
