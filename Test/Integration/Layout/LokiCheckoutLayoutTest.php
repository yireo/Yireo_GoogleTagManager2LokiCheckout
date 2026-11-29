<?php

declare(strict_types=1);

namespace Yireo\GoogleTagManager2LokiCheckout\Test\Integration\Layout;

use Loki\Components\Util\Controller\LayoutLoader;
use LokiCheckout\Core\ViewModel\CheckoutState;
use Magento\Catalog\Test\Fixture\Product as ProductFixture;
use Magento\Checkout\Model\Session as CheckoutSession;
use Magento\Framework\View\Element\AbstractBlock;
use Magento\Framework\View\Element\Template;
use Magento\Framework\View\LayoutInterface;
use Magento\Quote\Api\CartRepositoryInterface;
use Magento\Quote\Test\Fixture\AddProductToCart as AddProductToCartFixture;
use Magento\Quote\Test\Fixture\GuestCart as GuestCartFixture;
use Magento\Store\Model\ScopeInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

#[AppArea('frontend')]
#[AppIsolation(true)]
#[DbIsolation(true)]
#[DataFixture(ProductFixture::class, as: 'product')]
#[DataFixture(GuestCartFixture::class, as: 'cart')]
#[DataFixture(AddProductToCartFixture::class, ['cart_id' => '$cart.id$', 'product_id' => '$product.id$'])]
final class LokiCheckoutLayoutTest extends TestCase
{
    private const SCRIPT_BLOCKS = [
        'yireo_googletagmanager2.loki_checkout.script.localstorage-listener'
            => 'Yireo_GoogleTagManager2LokiCheckout::script/localstorage-listener.phtml',
        'yireo_googletagmanager2.pusher-script' => 'Yireo_GoogleTagManager2::hyva/script-pusher.phtml',
        'yireo_googletagmanager2.logger-script' => 'Yireo_GoogleTagManager2::hyva/script-logger.phtml',
    ];

    #[Config('googletagmanager2/settings/enabled', '1', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testScriptBlocksAreAddedToLokiScriptWhenGtmIsEnabled(): void
    {
        $layout = $this->getLayout();

        foreach (self::SCRIPT_BLOCKS as $blockName => $template) {
            $block = $layout->getBlock($blockName);
            self::assertInstanceOf(Template::class, $block, 'Block "' . $blockName . '" is missing');
            self::assertSame($template, $block->getTemplate());
            self::assertSame('loki.script', $layout->getParentName($blockName));
        }
    }

    #[Config('googletagmanager2/settings/enabled', '1', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testDataLayerBlocksUseTheAlpineTemplates(): void
    {
        $layout = $this->getLayout();

        $expectedTemplates = [
            'yireo_googletagmanager2.data-layer' => 'Yireo_GoogleTagManager2::hyva/data-layer.phtml',
            'yireo_googletagmanager2.script-additions' => 'Yireo_GoogleTagManager2::hyva/script-additions.phtml',
        ];

        foreach ($expectedTemplates as $blockName => $template) {
            $block = $layout->getBlock($blockName);
            self::assertInstanceOf(Template::class, $block, 'Block "' . $blockName . '" is missing');
            self::assertSame($template, $block->getTemplate());
        }
    }

    #[Config('googletagmanager2/settings/enabled', '1', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testLocalStorageListenerRendersThePusherCall(): void
    {
        $block = $this->getLayout()->getBlock('yireo_googletagmanager2.loki_checkout.script.localstorage-listener');
        self::assertInstanceOf(AbstractBlock::class, $block);

        $html = $block->toHtml();
        self::assertStringContainsString('loki:init:localstorage-store', $html);
        self::assertStringContainsString("Alpine.store('LocalStorage').get('loki-checkout')", $html);
        self::assertStringContainsString('yireoGoogleTagManager2Pusher(eventData, eventData.event)', $html);
    }

    #[Config('googletagmanager2/settings/enabled', '0', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testScriptBlocksAreNotAddedWhenGtmIsDisabled(): void
    {
        $layout = $this->getLayout();
        self::assertInstanceOf(AbstractBlock::class, $layout->getBlock('loki.script'));

        foreach (array_keys(self::SCRIPT_BLOCKS) as $blockName) {
            self::assertFalse($layout->getBlock($blockName), 'Block "' . $blockName . '" should not exist');
        }
    }

    private function getLayout(): LayoutInterface
    {
        $objectManager = Bootstrap::getObjectManager();
        $cart = DataFixtureStorageManager::getStorage()->get('cart');
        $cartId = (int)$cart->getId();
        $quote = $objectManager->get(CartRepositoryInterface::class)->get($cartId);

        $checkoutState = $objectManager->get(CheckoutState::class);
        $checkoutState->setQuote($quote);
        $checkoutState->setQuoteId($cartId);
        $objectManager->get(CheckoutSession::class)->replaceQuote($quote);

        return $objectManager->get(LayoutLoader::class)->load(['checkout_index_index'], [], true);
    }
}
