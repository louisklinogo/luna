const { createClient } = require('@open-wa/core');
const { PuppeteerDriver } = require('@open-wa/driver-puppeteer');

(async () => {
  try {
    const runtime = await createClient({
      sessionId: 'inspect-modules',
      sessionDataPath: './.data/inspect-openwa',
      headless: true,
      driver: new PuppeteerDriver(),
    });
    console.log('Client created, waiting 8s for WhatsApp Web modules...');
    await new Promise(r => setTimeout(r, 8000));
    const modules = await runtime.evaluateScript(`(() => {
      try {
        const req = window.require;
        const debug = req ? req('__debug') : null;
        if (!debug?.modulesMap) return { found: false, hasReq: Boolean(req) };
        const keys = Object.keys(debug.modulesMap);
        const matches = keys.filter(k => /link|pair|altdevice|device/i.test(k));

        // Also check WAWebLinkDeviceAction
        let linkAction = null;
        try {
          const mod = req('WAWebLinkDeviceAction');
          linkAction = mod ? Object.keys(mod) : null;
        } catch (e) {
          linkAction = { error: e.message };
        }

        return { found: true, total: keys.length, matches, linkAction };
      } catch (e) {
        return { error: e.message };
      }
    })()`);
    console.log('MODULE SEARCH RESULT:', JSON.stringify(modules, null, 2));
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err);
    process.exit(1);
  }
})();
