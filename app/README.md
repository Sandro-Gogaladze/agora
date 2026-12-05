# Agora website

The marketing site for Agora: a static, front-end-only site with no backend, no API calls and no real data.

- **Stack:** Next.js 16 (App Router, static export), Tailwind CSS 4, Motion, Lucide icons.
- **Pages:** one page, `/`, in two halves: **for shoppers** (how it works in four steps, safe by design, compare, connect, FAQ), then **for merchants** on its own warmer background (onboarding with verification, inside the assistant, paid orders, Pay with Agora on the shop's own checkout, pricing, sign-up form, FAQ). The header links to every main section and marks the one being read. `/privacy`, `/terms` and a 404 page; the old `/merchants` and `/pricing` addresses forward to their sections.
- **Themes:** dark (default) and light. The toggle is in the header and the choice is remembered.

## Run it locally

You need Node.js 20.9 or newer.

```bash
cd app
npm install
npm run dev          # development server with hot reload → http://localhost:3000
```

To build and preview the production version (plain HTML/CSS/JS in `out/`):

```bash
npm run build        # writes the static site to out/
npm start            # serves out/ → http://localhost:3000
```

Other scripts: `npm run lint` and `npm run typecheck`.

## Where the content lives

All sample content is in `src/content/`. To swap in real content, edit these files only; components read everything from them.

| File | What's in it |
|---|---|
| `src/content/site.ts` | **Connector URL** (defined once), site URL, contact email, navigation (grouped by audience), footer links, the optional custom-logo path |
| `src/content/shops.ts` | Shops and products: names, categories, product counts, last-updated times, prices, stock, product-page URLs, and the currency per shop. The hero's shop and product totals are counted from it |
| `src/content/scenarios.ts` | The hero story (one conversation from question to paid order under a bank mandate), the "How it works" story (mandate, bank, search, payment), the payment checked in "Safe by design", the "Without vs With Agora" scenarios, their benefit rows and metrics |
| `src/content/assistants.ts` | Setup steps for each assistant (with links to the official docs), "check it worked" prompts, and the support table |
| `src/content/pricing.ts` | Merchant pricing: the monthly range ($49–$149), what sets a merchant's price, and what's always included |
| `src/content/faqs.ts` | FAQs for shoppers and for merchants (pricing questions included) |
| `src/content/merchants.ts` | Merchant samples: onboarding demo, in-assistant example and the sample paid orders |
| `src/content/types.ts` | The shape of every content item |

Interface text (headings, buttons, labels, form messages, legal page placeholders) is in **`src/i18n/en.ts`**.

### Common edits

- **Connector URL:** change `CONNECTOR_URL` in `site.ts`. Every setup step, copy button and config snippet updates.
- **Prices and currency:** prices are plain numbers. The symbol comes from each shop's `currency` (`{ code, symbol, position }`), so any currency works.
- **Real product photos:** add `imageSrc` and `imageAlt` to a product. Without them, cards show generated artwork in the brand colours.
- **Real chat screenshots:** put images in `public/screens/`, then add `screenshot: { src: "/screens/book-with.png", alt: "…", width, height }` to the `without` or `with` side of a scenario. That side then shows the image instead of the mock-up.
- **Measured metrics:** edit the values in `scenarios.ts` and set `placeholder: false` to remove the badge.
- **An assistant you can't confirm:** set its `status: "coming-soon"`. The tile stays and the steps are replaced by "Coming soon".
- **Assistant logos:** tiles use two-letter monograms. To use official logos (following each brand's guidelines), put files in `public/assistants/` and set `logoSrc`.

## Brand

- **Colours:** design tokens are at the top of `src/app/globals.css`, with a dark and a light set. Graphite `#0B0B0C`, Carbon `#161618`, Bone `#ECE6DA` and Amber `#F2A93B` are used exactly as written on the brand sheet. The light-mode paper `#F4F2ED`, ink `#1A1917` and deep amber `#BA7D2D` are sampled from the sheet's light panel, which gives no hex values. Other greys are tints and shades derived from these.
- **Fonts (Google Fonts via `next/font`), following ElevenLabs' type system:**
  - Inter, loaded with its optical-size axis. At heading sizes the browser automatically uses the Inter Display cut, set at weight 300 as the closest free match for ElevenLabs' Waldenburg Light. Text is regular Inter at 400, as on the brand sheet.
  - Geist Mono, for code and URLs (ElevenLabs' mono).
  - Space Grotesk appears only in the wordmark, which is already SVG outlines.
- **Type scale:** defined once in `globals.css` (`type-display`, `type-heading`, `type-lead`, `type-title`, `type-body`, `type-caption`, `type-figure`, `eyebrow`). Titles are light and large, the quieter line under a page title is `type-subtitle`, and the amber `eyebrow` label above each section title is set as a pill so it reads at a glance. Text is 13–16px with slightly open tracking.
- **Logo:** `src/components/brand/Logo.tsx` is a clean SVG recreation of the mark (on its 14 × 11 grid) and the wordmark (Space Grotesk Medium, converted to outlines). To use your own file, put it in `public/` and set `SITE.customLogoSrc` in `site.ts`. The logo's middle bar is always Amber, in both themes. The browser-tab icons are `src/app/icon.svg`, `favicon.ico` and `apple-icon.png` (the same mark, middle bar Amber).

## Translation

All interface text is in `src/i18n/en.ts`. To add a language, copy it (for example `fr.ts`), translate the values and point `src/i18n/index.ts` at it. Text in `src/content/` is sample data; translate it per locale the same way.

## Accessibility and motion

- Keyboard: skip link, visible focus rings, and arrow-key navigation in the tabs and assistant picker. The FAQ is an accordion.
- `prefers-reduced-motion`: animations stop, the hero shows a finished conversation, and step guides don't auto-advance. The hero demo also has a pause button.
- Contrast: text tokens meet WCAG AA in both themes. The light-mode deep amber is only used for fills and icons, not small text. An axe-core audit of all pages in both themes reports no violations.

## Project layout

```
src/
  app/            pages (/, privacy, terms; merchants and pricing forward to /#…), layout, globals.css, icons
  content/        sample data (edit these)
  i18n/           interface text
  components/
    brand/        Logo
    ui/           Button, Badge, CopyButton, Tabs, Section, Reveal, RelativeTime, AudienceSwitch
    product/      ProductImage, ProductArt, ShopLogo
    chat/         AgoraWidget (Agora's cards and checkout as the assistant shows them today), AnimatedChat, ChatScreen, RealChat, ChatParts
    assistants/   AgentTile, StepGuide, StepMockup, SupportTable
    faq/          FAQ
    layout/       Header, Footer, ThemeToggle, Providers, SectionScroll (animated jumps to sections), Redirect
    sections/     page sections (home/, merchants/ incl. MerchantZone and PricingSection, LegalPage)
  lib/            formatting, theme script, class helper
```

## Placeholders to replace before launch

- **Connector URL:** `https://example.com/mcp` (`site.ts`)
- **Site URL and contact email:** `example.com` and `hello@example.com` (`site.ts`)
- **Comparison metrics:** every value (`scenarios.ts`)
- **Pricing:** the range, the factors and what's included (`pricing.ts`)
- **Support table:** works / product cards per assistant (`assistants.ts`). It's based on each assistant's docs; confirm with your own tests.
- **Sample paid orders** (`merchants.ts`): the products and prices are 8000 Vintages' own; buyers, order ids, references and times are made up
- **Shops and products:** real, from each shop's own website (`shops.ts`). Leonidas, Chocola, Parnasi and Palitra L have no logo file yet and show their initial; add one to `public/shops/` and set `logoSrc`
- **Privacy and Terms text** (`legal.*` in `en.ts`)
- **Merchant form:** validates and shows a success state but sends nothing. Hook up `onSubmit` in `src/components/sections/merchants/MerchantForm.tsx`.
- **Draft copy to review:** FAQ answers and promises such as "daily refresh" and "reply within one working day"
- **Logo:** recreated as SVG; swap in the master file via `SITE.customLogoSrc` if you prefer.
- **Light-mode colours:** sampled from the brand sheet; replace with exact hex values if you have them.
