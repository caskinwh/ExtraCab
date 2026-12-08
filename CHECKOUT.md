# Extra Cab checkout

Run `python3 checkout_server.py` from the repository root. The server serves `site/` and the checkout endpoints on port 3000, or the port specified by `PORT`. It calculates the order amount from the catalogue and a R300 VAT-inclusive courier charge per order. Product price changes need to be reflected in both `checkout_server.py` and `site/shop.js`.

## Payfast configuration

- `PAYFAST_MODE` selects `sandbox` or `live`.
- `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY` and `PAYFAST_PASSPHRASE` come from the corresponding Payfast account. Store live values in the host’s secret settings.
- `EXTRACAB_PUBLIC_ORIGIN` is the HTTPS storefront origin without a path. Payfast must be able to POST to `/api/checkout/payfast/notify` without signing in.
- `EXTRACAB_ORDER_DB` points to a SQLite file on persistent storage outside `site/`. Use separate files for sandbox and live orders.

The Payfast return page checks the stored order status. The server updates that status only after verifying the notification signature, merchant, amount and Payfast’s validation response. A browser return alone leaves the order pending.

Before launch, verify a full payment and notification on the intended host. The order database stores the cart and delivery details needed for fulfilment. Customer confirmation email and courier tracking are separate integrations.

New orders store item lines with a vehicle fitment, upholstery variant and quantity. Older Ranger-only orders may store quantities by variant.

## Newsletter offer

The same server records newsletter signups in the `newsletter_subscribers` table, including the offer agreed to and the signup timestamp. The signup endpoint uses `EXTRACAB_PUBLIC_ORIGIN` and works independently of Payfast. Connect the mailing provider and first-order discount redemption before launching the offer emails.
