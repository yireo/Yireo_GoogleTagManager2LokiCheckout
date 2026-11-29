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

        const listenerScript = page.locator('script', {hasText: 'loki:init:localstorage-store'})
            .filter({hasText: 'yireoGoogleTagManager2Pusher'});
        await expect(listenerScript).toHaveCount(1);
        expect(await listenerScript.evaluate(script => (script as HTMLScriptElement).nonce), 'Nonce of the listener script')
            .toBeTruthy();
        expect(cspViolations, 'No CSP violations').toEqual([]);
    });
});
