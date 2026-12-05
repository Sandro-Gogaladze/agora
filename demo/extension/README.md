# Agora pay: checkout button (concept demo)

A Chrome extension for recording the demo on one laptop. It adds a **Pay with Agora (bank mandate)** button to two real checkout pages:

| Site | Status | Where the button goes |
|---|---|---|
| **8000vintages.ge** | 8000 Vintages agreed to be shown in the demo | CS-Cart checkout (`/checkout-checkout/`), under "Billing Options" (inside the payment list once step four is open) |
| **extra.ge** | **Concept only.** An example of a big platform; extra.ge has not agreed to anything | the basket (`/basket`), under "continue to purchase" (or under the payment heading on the checkout page, if there is one) |

The button reads the order total from the page and opens the Agora payment screens on the local server: choose your bank → the bank's consent page → Face ID. Approving sends you back to the shop with a **Paid via Agora** overlay. Declining shows **Not paid**.

**Nothing is real on the money side.**

- The bank is the sandbox bank. No money moves.
- No order is placed and nothing is sent to the shop. The extension only changes the page in your own browser.
- Every screen carries an **Agora concept** or **DEMO** label.

## Run it

1. Start the local server:
   ```bash
   node src/shop/http.ts
   ```
   It listens on `http://localhost:8787`. The extension calls that address; change `AGORA` at the top of `content.js` if you use another port.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose this folder (`demo/extension`).
3. Put something in the cart on 8000vintages.ge, then open the checkout. On extra.ge, open the basket.
4. Click **Pay with Agora**.

The extension asks for no permissions. It is a content script on those two sites only. It reads the total and the item count from the page, and adds the button and the overlay.

## Notes for recording

- 8000 Vintages only shows its payment methods after the guest e-mail step. Before that, the button sits under the "Billing Options" heading.
- extra.ge needs a sign-in (phone, e-mail, Google or Facebook) before its checkout. Without one, the button stays on the basket summary.
- Empty the test carts afterwards. A guest cart is only kept in that browser.
- The chooser and consent screens are the same Bank of Georgia and TBC demo pages the shopping assistant's mandate uses (`src/pay/mandate-pages.ts`). The `/connect/pay` routes live in `src/pay/demo-site.ts`.
