/**
 * Site-wide settings. Edit here; everything else reads from this file.
 */

/**
 * The URL shoppers paste into their assistant: the live all-shops MCP on Cloud Run.
 * Defined once: setup steps, copy buttons, install links and config snippets all use it.
 */
export const CONNECTOR_URL = "https://agent-ready-georgia-360309906000.europe-west1.run.app/mcp";

/** Name used in assistant setup ("Name it Agora"). */
export const CONNECTOR_NAME = "Agora";

/**
 * Install links that open the assistant's "Add custom connector" box with Agora's name and
 * URL already filled in. The visitor still checks it and clicks Add; nothing is added silently.
 * Format: https://claude.com/docs/connectors/building/directory-vs-custom (checked 2026-11-28).
 * `org` is the same box on the Team/Enterprise admin page, for owners adding it for everyone.
 */
const ADD_CONNECTOR_QUERY = new URLSearchParams({
  modal: "add-custom-connector",
  connectorName: CONNECTOR_NAME,
  connectorUrl: CONNECTOR_URL,
}).toString();

export const INSTALL_LINKS = {
  claude: `https://claude.ai/customize/connectors?${ADD_CONNECTOR_QUERY}`,
  claudeOrg: `https://claude.ai/admin-settings/connectors?${ADD_CONNECTOR_QUERY}`,
} as const;

export const SITE = {
  name: "Agora",
  /** PLACEHOLDER — used for metadata only. */
  url: "https://example.com",
  /** PLACEHOLDER — shown on the legal pages. */
  contactEmail: "hello@example.com",
  /** PLACEHOLDER — legal entity name for the footer and legal pages. */
  legalName: "Agora",
  /**
   * Optional: path to your own logo file in /public (e.g. "/brand/agora-logo.svg").
   * When set, it replaces the built-in SVG logo everywhere. Leave null to use the built-in one.
   */
  customLogoSrc: null as string | null,
};

/**
 * Main navigation. Everything is one page: each link scrolls to a section of it ("/#…" also works
 * from the legal pages). Links are grouped by audience; the header draws a divider between groups.
 */
export const NAV_LINKS = [
  { id: "how", href: "/#how-it-works", group: "shoppers" },
  { id: "safety", href: "/#safety", group: "shoppers" },
  { id: "compare", href: "/#compare", group: "shoppers" },
  { id: "connect", href: "/#connect", group: "shoppers" },
  { id: "merchants", href: "/#merchants", group: "merchants" },
  { id: "pricing", href: "/#pricing", group: "merchants" },
] as const;

export const FOOTER_LINKS = {
  shoppers: [
    { id: "how", href: "/#how-it-works" },
    { id: "safety", href: "/#safety" },
    { id: "compare", href: "/#compare" },
    { id: "connect", href: "/#connect" },
    { id: "faq", href: "/#faq" },
  ],
  merchants: [
    { id: "merchants", href: "/#merchants" },
    { id: "onboarding", href: "/#onboarding" },
    { id: "orders", href: "/#orders" },
    { id: "pricing", href: "/#pricing" },
    { id: "book", href: "/#book" },
  ],
  legal: [
    { id: "privacy", href: "/privacy/" },
    { id: "terms", href: "/terms/" },
  ],
} as const;

/** The merchant sign-up form, at the end of the "For merchants" part of the page. */
export const MERCHANT_CTA_HREF = "/#book";
