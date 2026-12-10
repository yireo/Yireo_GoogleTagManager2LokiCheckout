# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.9] - 10 December 2026
### Fixed
- `begin_checkout` was pushed to the data layer multiple times because each Loki Checkout section reload produced a different event hash. This version now requires `yireo/magento2-googletagmanager2` 3.10.10 or newer.

## [2.0.8] - 25 November 2026
### Changed
- Drop PHP 8.1 support and add PHP 8.5 support
- Require `yireo/magento2-googletagmanager2` 3.10.9 or newer and declare the dependency on `loki-checkout/magento2-core`
- Remove the unneeded dependency on `Loki_Components`
- README: LokiCheckout_Core already adds CSP nonces to the inline scripts, so no extra CSP module is needed

### Fixed
- GTM checkout events were added to the checkout section even when Google Tag Manager was disabled in the configuration
- A failure while generating one GTM event (`begin_checkout`, `add_shipping_info` or `add_payment_info`) no longer breaks the checkout section or drops the other events
- Logging of failed GTM events no longer includes exception messages that may contain personal data
- Events that can not be encoded as JSON are dropped instead of breaking the checkout section
- The `add_payment_info` event now uses a fresh instance per request, so a cleared payment method is reported correctly

## [2.0.7] - 17 February 2026
### Fixed
- `await` for `Alpine.store('LocalStorage').get('loki-checkout')`

## [2.0.6] - 12 November 2025
### Fixed
- Rename LokiLocalStorage to LocalStorage
- Update keywords
- Update composer keywords
- Update composer keywords

## [2.0.5] - 22 October 2025
### Fixed
- Update MODULE.json with PHPCS severity 8
- Sort entries of module.xml file
- Sort dependencies of composer.json
- Copy generic CI/CD files
- Update MODULE.json

## [2.0.4] - 08 October 2025
### Fixed
- Do not apply hyva handle, but just copy all XML layout changes

## [2.0.3] - 29 September 2025
### Fixed
- Enable Alpine templates to call upon Yireo GTM properly
- Failsafe for when store is not present yet

## [2.0.2] - 27 September 2025
- Change container to block
- Prevent empty quote from causing exception
- New structure of localStorage listener

## [2.0.1] - 13 August 2025
### Fixed
- Prepare release
- Rename LokiDataLoaderComponentPartial to LokiLoadDataComponentPartial

## [2.0.0] - 22 July 2025
### Fixed
- Rename composer package from `yireo/magento2-loki*` to `loki/magento2*`
- Rename PHP namespace from `Yireo_Loki*` to `Loki*`

## [1.0.1] - 30 May 2025
### Fixed
- Fix potential issue of incomplete events

## [0.0.1] - 06 May 2025
### Added
- Initial release
