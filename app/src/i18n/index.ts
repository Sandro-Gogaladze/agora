import { createElement, Fragment, type ReactNode } from "react";
import { en, type Messages } from "./en";

/** Active locale. Add more dictionaries next to en.ts and switch here (or per route). */
export const locale = "en";

export const t: Messages = en;

/** Fill `{token}` placeholders: fmt("Step {n}", { n: 2 }) → "Step 2". */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** Like fmt(), but tokens can be React nodes: fmtNodes("Updated {time}", { time: <RelativeTime … /> }). */
export function fmtNodes(template: string, vars: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/g).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    return createElement(Fragment, { key: i }, key && key in vars ? vars[key] : part);
  });
}
