/**
 * Assistant setup guides and the support table.
 *
 * Steps were taken from each assistant's official documentation (see `docsUrl`),
 * checked on 2026-11-28. Menus change often: re-check before launch.
 *
 * - `status: "coming-soon"` hides the steps and shows a "Coming soon" tile. Use it
 *   for any assistant whose steps you can't confirm.
 * - `support` feeds the small support table:
 *     works        = Agora's tools can be used from this assistant
 *     productCards = the assistant can show Agora's interactive product cards
 *   "unconfirmed" renders as "Not confirmed". PLACEHOLDER: confirm each value with
 *   your own tests.
 * - The connector URL comes from ./site.ts (defined once).
 */
import { CONNECTOR_NAME, CONNECTOR_URL, INSTALL_LINKS } from "./site";
import type { Assistant } from "./types";

const VERIFY_PROMPT = `Use ${CONNECTOR_NAME} to find three Georgian wines under 50 ₾ that are in stock right now.`;

export const assistants: Assistant[] = [
  {
    id: "claude",
    name: "Claude",
    surface: "Web, desktop & mobile",
    status: "available",
    requirements:
      "Free (one custom connector), Pro, Max, Team and Enterprise. On Team and Enterprise, an owner adds it first.",
    docsUrl: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
    support: { works: "yes", productCards: "yes" },
    monogram: "Cl",
    quickAdd: {
      href: INSTALL_LINKS.claude,
      label: "Add to Claude",
      note: "Opens Claude with Agora already filled in. Click Continue, choose No sign in, then Add.",
      org: { href: INSTALL_LINKS.claudeOrg, label: "Team or Enterprise owner? Add it for your organization" },
    },
    steps: [
      {
        title: "Open Customize → Connectors",
        body: "In Claude on the web or desktop, open Customize, then Connectors.",
        mock: { type: "menu", title: "Claude", trail: ["Customize", "Connectors"] },
      },
      {
        title: "Add a custom connector",
        body: "Click Add, then Add custom connector. Name it Agora, paste the connector URL and click Continue.",
        copy: { label: "Connector URL", value: CONNECTOR_URL },
        mock: {
          type: "form",
          title: "Add custom connector",
          fields: [
            { label: "Name", value: CONNECTOR_NAME },
            { label: "Remote MCP server URL", value: CONNECTOR_URL, mono: true },
          ],
          submit: "Continue",
        },
      },
      {
        title: "Choose “No sign in”, then Add",
        body: "Agora doesn't need an account. Under Authentication, choose No sign in and click Add.",
        mock: {
          type: "choice",
          title: "Authentication",
          options: ["Sign in now", "Sign in when needed", "No sign in"],
          selected: 2,
          submit: "Add",
        },
      },
      {
        title: "Switch it on in a chat",
        body: "In any chat, click + (or type /), open Connectors and switch on Agora.",
        mock: { type: "toggle", title: "Connectors", items: [CONNECTOR_NAME], on: CONNECTOR_NAME },
      },
    ],
    verify: {
      prompt: VERIFY_PROMPT,
      expect: "Claude runs an Agora search, then shows product cards with exact prices and a link to each shop.",
    },
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    surface: "Web",
    status: "available",
    requirements:
      "ChatGPT on the web, on Pro, Business and Enterprise/Edu plans. In a Business workspace, an admin or owner adds it.",
    docsUrl: "https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta",
    support: { works: "yes", productCards: "yes" },
    monogram: "Gp",
    steps: [
      {
        title: "Open Plugins",
        body: "On the web, go to chatgpt.com/plugins.",
        mock: { type: "menu", title: "ChatGPT", trail: ["Plugins"] },
      },
      {
        title: "Add a custom MCP server",
        body: "Select +, then Add custom MCP server. Name it Agora and paste the connector URL under Connection.",
        copy: { label: "Connector URL", value: CONNECTOR_URL },
        mock: {
          type: "form",
          title: "Add custom MCP server",
          fields: [
            { label: "Name", value: CONNECTOR_NAME },
            { label: "Connection", value: CONNECTOR_URL, mono: true },
          ],
        },
      },
      {
        title: "Choose “No authentication” and create",
        body: "Pick No authentication, tick “I understand and want to continue”, then select Create as a plugin and install it.",
        mock: {
          type: "choice",
          title: "Authentication",
          options: ["OAuth", "No authentication"],
          selected: 1,
          checkbox: "I understand and want to continue",
          submit: "Create as a plugin",
        },
      },
      {
        title: "Pick it in a chat",
        body: "In the prompt box, type @ and choose Agora.",
        mock: { type: "composer", typed: "@", picker: [CONNECTOR_NAME], pick: CONNECTOR_NAME },
      },
    ],
    verify: {
      prompt: `@${CONNECTOR_NAME} find three Georgian wines under 50 ₾ that are in stock right now.`,
      expect: "ChatGPT calls Agora and shows products with exact prices and a link to each shop.",
    },
  },
  {
    id: "gemini",
    name: "Gemini",
    surface: "Web app",
    status: "available",
    requirements:
      "The Gemini web app with a personal Google Account (not work or school accounts). Availability is limited; check Google's requirements.",
    docsUrl: "https://support.google.com/gemini/answer/17209137",
    support: { works: "yes", productCards: "unconfirmed" },
    monogram: "Ge",
    steps: [
      {
        title: "Open Settings → Connected Apps",
        body: "On gemini.google.com, click Settings, then Connected Apps.",
        mock: { type: "menu", title: "Gemini", trail: ["Settings", "Connected Apps"] },
      },
      {
        title: "Add a custom app",
        body: "Under Custom apps, click Add a custom app and paste the connector URL.",
        copy: { label: "Connector URL", value: CONNECTOR_URL },
        mock: {
          type: "form",
          title: "Add a custom app",
          fields: [{ label: "MCP server URL", value: CONNECTOR_URL, mono: true }],
          submit: "Next",
        },
      },
      {
        title: "Click Next and finish",
        body: "Click Next and follow the on-screen steps. Agora then appears under Custom apps.",
        mock: { type: "status", title: "Custom apps", item: CONNECTOR_NAME, label: "Connected" },
      },
    ],
    verify: {
      prompt: VERIFY_PROMPT,
      expect: "Gemini uses Agora and answers with exact prices and a link to each shop.",
    },
  },
];
