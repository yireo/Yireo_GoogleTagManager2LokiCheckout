<?php

declare(strict_types=1);

namespace Yireo\GoogleTagManager2LokiCheckout\Test\Integration\Controller;

use Magento\Catalog\Test\Fixture\Product as ProductFixture;
use Magento\Checkout\Model\Session as CheckoutSession;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Framework\Serialize\Serializer\Json;
use Magento\Quote\Api\CartRepositoryInterface;
use Magento\Quote\Test\Fixture\AddProductToCart as AddProductToCartFixture;
use Magento\Quote\Test\Fixture\GuestCart as GuestCartFixture;
use Magento\Store\Model\ScopeInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractController;

#[AppArea('frontend')]
#[DbIsolation(true)]
#[DataFixture(ProductFixture::class, as: 'product')]
#[DataFixture(GuestCartFixture::class, as: 'cart')]
#[DataFixture(AddProductToCartFixture::class, ['cart_id' => '$cart.id$', 'product_id' => '$product.id$'])]
final class SectionLoadTest extends AbstractController
{
    #[Config('googletagmanager2/settings/enabled', '1', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testLokiCheckoutSectionContainsBeginCheckoutEvent(): void
    {
        $section = $this->loadLokiCheckoutSection();
        $product = DataFixtureStorageManager::getStorage()->get('product');

        self::assertArrayHasKey('gtm_events', $section);
        $events = array_column(array_filter($section['gtm_events'], 'is_array'), null, 'event');
        self::assertArrayHasKey('begin_checkout', $events);
        $itemIds = array_column($events['begin_checkout']['ecommerce']['items'], 'item_id');
        self::assertContains($product->getSku(), $itemIds);
    }

    #[Config('googletagmanager2/settings/enabled', '0', ScopeInterface::SCOPE_STORE)]
    #[Config('googletagmanager2/settings/id', 'GTM-TEST', ScopeInterface::SCOPE_STORE)]
    public function testLokiCheckoutSectionHasNoGtmEventsWhenGtmIsDisabled(): void
    {
        $section = $this->loadLokiCheckoutSection();

        self::assertArrayHasKey('cart_items', $section);
        self::assertArrayNotHasKey('gtm_events', $section);
    }

    private function loadLokiCheckoutSection(): array
    {
        $cart = DataFixtureStorageManager::getStorage()->get('cart');
        $quote = $this->_objectManager->get(CartRepositoryInterface::class)->get((int)$cart->getId());
        $this->_objectManager->get(CheckoutSession::class)->replaceQuote($quote);

        $request = $this->getRequest();
        self::assertInstanceOf(HttpRequest::class, $request);
        $request->setParam('sections', 'loki-checkout');
        $this->dispatch('customer/section/load');

        $response = $this->getResponse();
        self::assertInstanceOf(HttpResponse::class, $response);
        self::assertSame(200, $response->getHttpResponseCode());
        $data = $this->_objectManager->get(Json::class)->unserialize((string)$response->getBody());
        self::assertIsArray($data);
        self::assertArrayHasKey('loki-checkout', $data);

        return $data['loki-checkout'];
    }
}
