// Agora's icon, for anything that shows the connector: the MCP server's own identity (`serverInfo.icons`,
// MCP 2025-11-25) and the usual favicon files at the server's root, which favicon services read.
// The files in brand/ are the website's icon (app/src/app/icon.svg) and PNGs rendered from it.

import { readFileSync } from "node:fs";

const file = (name: string) => readFileSync(new URL(`./brand/${name}`, import.meta.url));
const SVG = file("agora-icon.svg");
const PNG_128 = file("agora-icon-128.png");

/** Served at the server's root, by path. */
const FILES: Record<string, { body: Buffer; type: string }> = {
  "/favicon.ico": { body: file("favicon.ico"), type: "image/x-icon" },
  "/favicon.svg": { body: SVG, type: "image/svg+xml" },
  "/icon.svg": { body: SVG, type: "image/svg+xml" },
  "/icon.png": { body: file("agora-icon-512.png"), type: "image/png" },
  "/apple-touch-icon.png": { body: file("agora-icon-180.png"), type: "image/png" },
};
export const brandFile = (path: string) => FILES[path];

/** `<head>` tags for the server's own page, so crawlers find the icon. */
export const ICON_LINKS = `<link rel=icon href=/favicon.ico sizes=any><link rel=icon href=/icon.svg type="image/svg+xml"><link rel=icon href=/icon.png type=image/png sizes=512x512><link rel=apple-touch-icon href=/apple-touch-icon.png>`;

/** The icons in the server's identity: data URIs, so they work whatever address the server has. */
export const SERVER_ICONS = [
  { src: "data:image/svg+xml;base64," + SVG.toString("base64"), mimeType: "image/svg+xml", sizes: ["any"] },
  { src: "data:image/png;base64," + PNG_128.toString("base64"), mimeType: "image/png", sizes: ["128x128"] },
];
