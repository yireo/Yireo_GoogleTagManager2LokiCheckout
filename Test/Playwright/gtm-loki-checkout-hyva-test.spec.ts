import {defineLokiCheckoutGtmTests, expect, HYVA, setupGtmCheckout, test} from './lib/loki-checkout-gtm';

defineLokiCheckoutGtmTests(HYVA);

test.describe('GTM in the Loki Checkout CSP (Hyvä)', function () {
    test('renders the localStorage listener with a CSP nonce and without violations', async function ({page, context, dataLayer}) {
        const cspViolations: string[] = [];
        page.on('console', message => {
            if (message.text().includes('Content Security Policy')) {
                cspViolations.push(message.text());
            }
        });

        await setupGtmCheckout(page, context, HYVA);
        await dataLayer.event('begin_checkout').toBePushed();

        const nonces = await page.evaluate(() => Array.from(document.querySelectorAll('script'))
            .filter(script => (script.textContent ?? '').includes('loki:init:localstorage-store')
                && (script.textContent ?? '').includes('yireoGoogleTagManager2Pusher'))
            .map(script => script.nonce));
        expect(nonces, 'Listener scripts').toHaveLength(1);
        expect(nonces[0], 'Nonce of the listener script').toBeTruthy();
        expect(cspViolations, 'No CSP violations').toEqual([]);
    });
});
