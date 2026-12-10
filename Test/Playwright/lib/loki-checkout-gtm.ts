import {test as lokiTest, expect} from '@loki/test';
import {setupCheckout} from '@loki/setup-checkout';
import {DataLayer, defaultConfig as gtmDefaultConfig} from '@yireo-googletagmanager/gtm-objects';
import type {BrowserContext, Page} from '@playwright/test';

export type Theme = {
    name: string;
    theme: string;
};

export const LUMA: Theme = {name: 'Luma', theme: 'Magento/luma'};
export const HYVA: Theme = {name: 'Hyvä', theme: 'Hyva/default-csp'};

export const test = lokiTest.extend<{ dataLayer: DataLayer }>({
    dataLayer: async ({page}, use) => {
        const dataLayer = new DataLayer(page);
        await dataLayer.install();
        await use(dataLayer);
    },
});

export {expect};

const token = () => encodeURIComponent(process.env.TEST_TOKEN ?? '');

function getCheckoutConfig(theme: Theme, config: Record<string, any>) {
    return {
        theme: theme.theme,
        product: true,
        profile: 'netherlands',
        modules: ['Yireo_GoogleTagManager2'],
        customer: {
            login: false,
            email: 'playwright@loki-checkout.com',
            firstname: 'Paul',
            lastname: 'Laywright',
        },
        config: {
            ...gtmDefaultConfig,
            'loki_checkout/general/theme': 'onestep',
            'checkout/options/enable_agreements': 0,
            'checkout/options/enable_guest_checkout_login': 0,
            'loki_base/messages/timeout': 0,
            'carriers/flatrate/active': 1,
            'payment/checkmo/active': 1,
            'payment/banktransfer/active': 1,
            ...config,
        },
    };
}

const themeErrors: Record<string, string[]> = {};

async function getThemeErrors(page: Page, theme: Theme): Promise<string[]> {
    if (themeErrors[theme.theme] !== undefined) {
        return themeErrors[theme.theme];
    }

    const response = await page.request.post('/loki_functional_tests/index/configure?token=' + token(), {
        form: {config: JSON.stringify({theme: theme.theme})},
    });

    const data = await response.json();
    themeErrors[theme.theme] = data.result?.theme?.errors ?? [];

    return themeErrors[theme.theme];
}

export async function setupGtmCheckout(
    page: Page,
    context: BrowserContext,
    theme: Theme,
    config: Record<string, any> = {}
) {
    const errors = await getThemeErrors(page, theme);
    test.skip(errors.includes(`Theme "${theme.theme}" not found`), `Theme "${theme.theme}" is not installed`);
    expect(errors, `Errors while switching to theme "${theme.theme}"`).toEqual([]);

    await setupCheckout(page as any, context, getCheckoutConfig(theme, config));
    await page.waitForLoadState('networkidle').catch(() => undefined);
}

async function waitForLokiAjax(page: Page, action: () => Promise<void>) {
    const ajaxDone = page.evaluate(() => new Promise(resolve => {
        document.addEventListener('loki-components.ajax.done', resolve, {once: true});
        setTimeout(resolve, 10000);
    }));

    await action();
    await ajaxDone;
}

async function selectMethod(page: Page, type: 'shipping' | 'payment', methodCode: string) {
    const locator = page.locator(`#loki-checkout-${type}-methods-field-${methodCode.replaceAll('_', '-')}`);
    await expect(locator, `${type} method "${methodCode}"`).toBeVisible();
    if (await locator.isChecked()) {
        return;
    }

    await waitForLokiAjax(page, async () => {
        await locator.check();
        await locator.blur();
    });
    await expect(locator).toBeChecked();
}

export async function selectShippingMethod(page: Page, methodCode: string) {
    await selectMethod(page, 'shipping', methodCode);
}

export async function selectPaymentMethod(page: Page, methodCode: string) {
    await selectMethod(page, 'payment', methodCode);
}

export async function getCheckoutSectionFromLocalStorage(page: Page): Promise<any> {
    return page.evaluate(() => {
        const data = JSON.parse(localStorage.getItem('mage-cache-storage') || '{}');
        return data['loki-checkout'] ?? null;
    });
}

export function defineLokiCheckoutGtmTests(theme: Theme) {
    test.describe.configure({mode: 'serial'});

    test.describe(`GTM events in the Loki Checkout (${theme.name})`, function () {
        test('pushes begin_checkout when opening the checkout', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme);

            const beginCheckout = await dataLayer.event('begin_checkout').toHaveValidEcommerce({requireQuantity: true});
            beginCheckout.expectItemCount(1);
            expect(beginCheckout.getItem(0)!.quantity).toBe(1);
            expect(beginCheckout.get('meta'), 'Meta data is stripped before pushing').toBeUndefined();

            await dataLayer.event('begin_checkout').toBePushedTimes(1);
            await dataLayer.event('add_payment_info').notToBePushed();
        });

        test('pushes add_shipping_info when selecting a shipping method', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme);
            const beginCheckout = await dataLayer.event('begin_checkout').toBePushed();

            await selectShippingMethod(page, 'flatrate_flatrate');

            const shippingInfo = await dataLayer
                .event('add_shipping_info')
                .where({ecommerce: {shipping_tier: 'flatrate_flatrate'}})
                .toHaveValidEcommerce();
            expect(shippingInfo.getItem(0)!.item_id).toBe(beginCheckout.getItem(0)!.item_id);

            await dataLayer.expectEventOrder(['begin_checkout', 'add_shipping_info']);
            await dataLayer.event('add_shipping_info').toBePushedTimes(1);
        });

        test('pushes add_payment_info for every selected payment method', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme);
            await dataLayer.event('begin_checkout').toBePushed();

            await selectShippingMethod(page, 'flatrate_flatrate');
            await dataLayer.event('add_shipping_info').toBePushed();

            await selectPaymentMethod(page, 'checkmo');
            await dataLayer.event('add_payment_info').where({ecommerce: {payment_type: 'checkmo'}}).toBePushedTimes(1);

            await selectPaymentMethod(page, 'banktransfer');
            await dataLayer.event('add_payment_info').where({ecommerce: {payment_type: 'banktransfer'}}).toBePushedTimes(1);

            await dataLayer.expectEventOrder(['begin_checkout', 'add_shipping_info', 'add_payment_info']);
            await dataLayer.expectNoDuplicateEvents();
        });

        test('pushes every checkout event once after reloading', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme);
            await selectShippingMethod(page, 'flatrate_flatrate');
            await selectPaymentMethod(page, 'checkmo');
            await dataLayer.event('add_payment_info').toBePushed();

            await page.reload();
            await page.waitForLoadState('networkidle').catch(() => undefined);

            await dataLayer.event('begin_checkout').toBePushedTimes(1);
            await dataLayer.event('add_shipping_info').where({ecommerce: {shipping_tier: 'flatrate_flatrate'}}).toBePushedTimes(1);
            await dataLayer.event('add_payment_info').where({ecommerce: {payment_type: 'checkmo'}}).toBePushedTimes(1);
            await dataLayer.expectNoDuplicateEvents();
        });

        test('stores the GTM events in the loki-checkout section', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme);
            await dataLayer.event('begin_checkout').toBePushed();

            await expect.poll(async () => (await getCheckoutSectionFromLocalStorage(page))?.gtm_events, {
                message: 'gtm_events in the loki-checkout section in localStorage',
            }).toEqual(expect.arrayContaining([expect.objectContaining({event: 'begin_checkout'})]));
        });

        test('does not push checkout events when GTM is disabled', async function ({page, context, dataLayer}) {
            await setupGtmCheckout(page, context, theme, {'googletagmanager2/settings/enabled': 0});

            await expect(page.locator('#loki-checkout-shipping-methods-field-flatrate-flatrate')).toBeVisible();
            await selectShippingMethod(page, 'flatrate_flatrate');

            await dataLayer.expectDisabled();
            await dataLayer.event('begin_checkout').notToBePushed();
            await dataLayer.event('add_shipping_info').notToBePushed({wait: 0});
            expect(await page.evaluate(() => typeof (window as any).yireoGoogleTagManager2Pusher)).toBe('undefined');

            const section = await page.evaluate(() => (window as any).Alpine.store('LocalStorage').get('loki-checkout'));
            expect(section, 'loki-checkout section loaded via the LocalStorage store').toBeTruthy();
            expect(section.gtm_events, 'No GTM events in the loki-checkout section').toBeUndefined();
        });
    });
}
