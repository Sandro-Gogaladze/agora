// The screens of an agent-payment mandate, in the BOG and TBC demo style of demo-pages.ts:
//   Agora   /mandate/<id>                choose your bank (same pattern as the payment chooser);
//           /mandate/<id>?bank=<id>      straight to that bank (the chat card's bank buttons)
//   bank    /sandbox-bank/mandates/<id>  consent: the mandate's fields (as in a commercial VRP consent), the
//                                        shops, the account; "Confirm with Face ID" or "Decline"
//           …?step=faceid                Face ID (simulated), then back to Agora
//   Agora   /mandate/<id>/done           approved (or not), then the tab closes itself: the chat card has
//                                        already seen the approval and carried on.
// From the chat to the done page the tab keeps ONE history entry (redirects, location.replace, fetch), so
// the browser lets the done page close it.
//   bank    /sandbox-bank/app            the bank app: agent payments, a mandate's purchases and refunds,
//                                        pause / resume / revoke, live notifications, a new standing mandate,
//                                        demo controls
// Every screen keeps the DEMO banner: made-up accounts, no real money, Face ID is simulated.

import type { IncomingMessage, ServerResponse } from "node:http";
import { esc } from "./bank-pages.ts";
import { bankLogo } from "./logos.ts";
import { formatIban } from "./iban.ts";
import { buyerAccounts, mandatesConfig, paymentsConfig, publicBase } from "./config.ts";
import { load, type AgoraMandate, type Mandate, type State } from "./store.ts";
import { authoriseMandate, CATEGORY_WORDS, clearDeclines, createMandate, declineNext, getMandate, limitText, mandatesFor, MandateError, notificationsFor, remaining, setMandateState } from "./mandates.ts";
import { beginMandateAtBank, findAgoraMandate, handleBankCallback, mandateRules, refreshAgora, tbilisiTime } from "./agentic.ts";
import { registry, isVerified, payeeOf } from "./registry.ts";

const gel = (n: number) => (Math.round(n * 100) / 100).toFixed(2) + " ₾";
const catWord = (c: string) => CATEGORY_WORDS[c] ?? c;
const isBog = (bankId?: string) => bankId === "bog-demo";
const bankName = (bankId?: string) => isBog(bankId) ? "Bank of Georgia" : "TBC Bank";
const NOTICE = `<div class="notice">DEMO · simulated bank · made-up accounts · no real money</div>`;

// ---------- Shared look (from demo-pages.ts) ----------

function shell(bankId: string | undefined, title: string, body: string, extraHead = "") {
  const bog = isBog(bankId);
  const accent = bog ? "#ff6d00" : "#00adee", bar = bog ? "#142538" : "#192529", bg = bog ? "#f3f3f3" : "#fff";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="color-scheme" content="light"><title>${esc(title)} · ${bankName(bankId)} · Demo</title>${extraHead}<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:${bg};color:#191d22}button,select,input{font:inherit}a{color:${accent}}
.screen{max-width:430px;min-height:100dvh;margin:auto;display:flex;flex-direction:column;background:${bg}}
.notice{background:#fff3cd;color:#604400;text-align:center;font-size:10px;font-weight:700;padding:5px}
.bar{height:46px;background:${bar};display:flex;align-items:center;gap:10px;padding:0 16px;color:#fff}.bar .t{font-weight:600;font-size:13px}.bar .right{margin-left:auto;color:#bcc6ce;font-size:12px}.bar a{color:#fff;text-decoration:none}
.close{border:0;background:none;color:${bog ? "#fff" : "#00adee"};font-size:21px;cursor:pointer;padding:0}
.body{flex:1;padding:18px 16px 22px}.sheet{background:#fff;border-radius:${bog ? "10px" : "0"};padding:18px 16px}
h1{font-size:16px;margin:0 0 6px}h2{font-size:13px;margin:18px 0 8px;color:#55606a;font-weight:600;text-transform:uppercase;letter-spacing:.03em}
.muted{color:#7c848c;font-size:12px}.small{font-size:11px;color:#7c848c}
.who{display:flex;gap:10px;align-items:center;padding:10px;border:1px solid #eceff1;border-radius:8px}.who .mark{width:34px;height:34px;border-radius:50%;background:#180637;color:#fff;display:grid;place-items:center;font-weight:800;font-size:12px;flex:none}
.quote{margin:10px 0 0;padding:9px 11px;background:#f6f8f9;border-left:3px solid ${accent};font-size:12px;color:#3b454e}
ul.rules{list-style:none;padding:0;margin:0;border:1px solid #e8e8e8;border-radius:6px;overflow:hidden}ul.rules li{padding:9px 11px;font-size:12px;border-bottom:1px solid #eee;display:flex;gap:8px}ul.rules li:last-child{border:0}ul.rules li::before{content:"✓";color:${accent};font-weight:700}
.row{display:flex;justify-content:space-between;gap:12px;padding:7px 10px;font-size:12px;border-bottom:1px solid #eee}.row:last-child{border:0}.row span:last-child{text-align:right;overflow-wrap:anywhere}
.rows{border:1px solid #e8e8e8;border-radius:5px;overflow:hidden}
.shops{display:flex;flex-wrap:wrap;gap:6px}.chip{font-size:11px;padding:3px 8px;border-radius:99px;background:#f1f4f6;color:#38434c}.chip.plan{background:${bog ? "#fff1e6" : "#e3f5fc"};color:${bog ? "#a64700" : "#00739e"};font-weight:600}
select{color:#41484d;background:#fff;border:1px solid #e5e5e5;border-radius:4px;font-size:12px;padding:10px;width:100%;margin-top:6px}
.primary{display:block;width:100%;border:0;border-radius:${bog ? "4px" : "6px"};background:${accent};color:#fff;padding:13px;font-size:13px;font-weight:600;cursor:pointer;text-align:center;text-decoration:none;margin-top:16px}
.ghost{display:block;width:100%;border:0;background:none;color:${bog ? "#7c848c" : "#8bc7d7"};padding:12px;font-size:12px;cursor:pointer}
.note{background:#f3f5f5;padding:10px 11px;font-size:11px;color:#344149;border-radius:4px;margin-top:12px}
.error{font-size:12px;color:#be3030;margin:10px 0 0}
.lead{font-size:12.5px;color:#55606a;margin:0 0 4px}
.vrp{border:1px solid #e8e8e8;border-radius:6px;overflow:hidden}.vrp .r{display:grid;grid-template-columns:auto 1fr;gap:1px 12px;padding:8px 11px;border-bottom:1px solid #eee;align-items:baseline}.vrp .r:last-child{border:0}.vrp .k{font-size:12px;color:#55606a}.vrp .v{font-size:12.5px;font-weight:600;text-align:right;overflow-wrap:anywhere}.vrp .c{grid-column:1/-1;font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:#9aa3ab}
.fc{font:10px ui-monospace,SFMono-Regular,Menlo,monospace;color:#9aa3ab;font-weight:400;text-transform:none;letter-spacing:0;margin-left:6px}
.bottom{margin-top:auto;background:${bog ? bar : "#fff"};padding:12px 0 7px}.home{width:130px;max-width:40%;height:4px;border-radius:4px;margin:auto;background:${bog ? "#fff" : "#181818"}}
.intro{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;background:${bog ? "#071b2b" : "#fff"};color:${bog ? "#fff" : "#191d22"};padding:50px 16px 20px}.intro h1{font-size:14px;margin:16px 0 5px}.intro p{font-size:11px;max-width:320px;color:${bog ? "#b6c5cf" : "#7c848c"}}
.loading{margin-top:30px;display:flex;flex-direction:column;align-items:center;gap:10px}.progress{width:180px;height:4px;border-radius:4px;background:${bog ? "rgba(255,255,255,.14)" : "#e3f5fc"};overflow:hidden}.progress span{display:block;height:100%;width:0;border-radius:4px;background:${bog ? "#ff9f00" : "#00adee"};animation:fill 1.8s ease-in-out forwards}@keyframes fill{to{width:100%}}
.face{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:40px 16px;background:${bog ? "#071b2b" : "#fff"};color:${bog ? "#fff" : "#191d22"};text-align:center}
.scan{position:relative;width:132px;height:132px}.scan svg{width:100%;height:100%}.scan .beam{position:absolute;left:10px;right:10px;height:3px;border-radius:3px;background:${accent};box-shadow:0 0 14px ${accent};animation:beam 1.1s ease-in-out 2 alternate;top:12px}
@keyframes beam{to{top:116px}}.ok-mark{opacity:0;transform:scale(.6);animation:pop .35s ease-out 2.2s forwards}@keyframes pop{to{opacity:1;transform:none}}.face-line{animation:fade .3s ease-out 2.2s forwards}@keyframes fade{to{opacity:0}}
.face p{margin:0;font-size:12px;color:${bog ? "#b6c5cf" : "#7c848c"}}.face b{font-size:15px}
.bar-meter{height:6px;border-radius:6px;background:#eceff1;overflow:hidden;margin:6px 0 4px}.bar-meter span{display:block;height:100%;background:${accent}}
.card{background:#fff;border:1px solid #eceff1;border-radius:10px;padding:12px;margin-bottom:10px;display:block;color:inherit;text-decoration:none}
.status{font-size:10px;font-weight:700;padding:2px 8px;border-radius:99px;text-transform:uppercase;letter-spacing:.03em}.st-active{background:#e6f6ec;color:#1f7a4d}.st-paused{background:#fff4d6;color:#7a5200}.st-revoked,.st-rejected,.st-expired{background:#fde8e7;color:#b3261e}.st-completed{background:#eceff1;color:#55606a}.st-awaiting_authorisation{background:#e3f5fc;color:#00739e}
.feed .n{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid #eee}.feed .n:last-child{border:0}.feed .ic{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;flex:none;background:#e6f6ec;color:#1f7a4d}.feed .n.blocked .ic{background:#fde8e7;color:#b3261e}.feed .n.refund .ic{background:#e3f5fc;color:#00739e}.feed .n.mandate .ic{background:#f1f4f6;color:#55606a}.feed .n.fresh{animation:flash 1.6s ease-out}@keyframes flash{from{background:#fff7d6}}
.tabs{display:flex;gap:6px;margin:0 0 12px}.tabs a{flex:1;text-align:center;padding:8px;border-radius:6px;background:#fff;border:1px solid #eceff1;color:#38434c;text-decoration:none;font-size:12px;font-weight:600}.tabs a.on{border-color:${accent};color:${accent}}
.actions{display:flex;gap:8px;margin-top:10px}.actions form{flex:1}.btn{width:100%;padding:10px;border-radius:6px;border:1px solid #dfe3e6;background:#fff;cursor:pointer;font-size:12px;font-weight:600}.btn.danger{color:#b3261e;border-color:#f1c3bf}
label.f{display:block;font-size:11px;color:#7c848c;margin-top:10px}label.f input,label.f select{display:block;width:100%;margin-top:4px;padding:9px;border:1px solid #e5e5e5;border-radius:4px;font-size:13px;background:#fff}
table.items{width:100%;border-collapse:collapse;font-size:12px}table.items td{padding:6px 0;border-bottom:1px solid #f0f0f0;vertical-align:top}table.items td.r{text-align:right;white-space:nowrap}
@media (prefers-reduced-motion:reduce){.progress span{animation:none;width:100%}.scan .beam{animation:none}.ok-mark{animation:none;opacity:1;transform:none}}
@media (min-width:760px){html,body{background:${bog ? "#e6ebf0" : "#eaf2f5"}}.screen{max-width:960px;min-height:0;margin:40px auto;border-radius:18px;overflow:hidden;box-shadow:0 20px 60px rgba(7,27,43,.18)}.bottom{display:none}.bar{height:56px;padding:0 24px}.body{padding:28px 40px 36px}.cols{display:grid;grid-template-columns:1fr 1fr;gap:32px;align-items:start}.intro,.face{min-height:480px;justify-content:center}.intro h1{font-size:22px}.intro p{font-size:14px;max-width:520px}.progress{width:280px;height:5px}.scan{width:168px;height:168px}.scan .beam{animation-name:beam2}@keyframes beam2{to{top:152px}}h1{font-size:20px}.row,ul.rules li{font-size:13px}.primary{font-size:14px}.app-cols{display:grid;grid-template-columns:1.2fr 1fr;gap:28px;align-items:start}}
</style></head><body><main class="screen">${NOTICE}${body}<div class="bottom"><div class="home"></div></div></main></body></html>`;
}

const topBar = (bankId: string | undefined, title: string, right = "⌕ &nbsp; ⌂", back?: string) =>
  `<div class="bar">${back ? `<a class="close" href="${esc(back)}" aria-label="Back">‹</a>` : bankLogo(bankId ?? "tbc-demo", 22)}<span class="t">${esc(title)}</span><span class="right">${right}</span></div>`;

function rulesFor(m: Mandate) {
  const out = [
    m.kind === "task" ? `Up to ${gel(m.max_total_gel ?? 0)} in total, in at most ${m.max_payments} payment${m.max_payments === 1 ? "" : "s"}` : `Up to ${gel(m.period!.max_gel)} a ${m.period!.unit}, at most ${m.max_payments} payments`,
    ...(m.max_per_payment_gel < (m.max_total_gel ?? m.period?.max_gel ?? Infinity) ? [`At most ${gel(m.max_per_payment_gel)} per payment`] : []),
    // "Other goods" says nothing to a buyer: a one-shop payment is already bounded by the shop.
    ...(m.categories.some(c => c !== "other") ? [`Only ${m.categories.map(catWord).join(", ")}`] : []),
    m.payees.length === 1 ? `Only ${m.payees[0].name}, paid straight to its own account` : `Only the ${m.payees.length} shops below, paid straight to their own accounts`,
    `Until ${tbilisiTime(m.valid_until)}`,
    `You can pause or stop it any time in the app`,
  ];
  return `<ul class="rules">${out.map(r => `<li>${esc(r)}</li>`).join("")}</ul>`;
}

function plannedTable(m: Pick<Mandate, "planned_items" | "max_payments">) {
  if (!m.planned_items.length) return "";
  return `<table class="items">${m.planned_items.map(p => `<tr><td>${p.quantity} × ${esc(p.title)}<div class="small">${esc(p.merchant)}${p.reason ? " · " + esc(p.reason) : ""}</div></td><td class="r">${gel(p.unit_price * p.quantity)}</td></tr>`).join("")}</table>
${m.max_payments > 1 ? `<p class="small" style="margin:6px 0 0">Planned by your assistant, before delivery. Shown so you know what's coming; your bank enforces the rules above, not this list.</p>` : ""}`;
}

function shopChips(m: Pick<Mandate, "payees" | "planned_items">) {
  const planned = new Set(m.planned_items.map(p => p.merchant_id));
  const sorted = [...m.payees].sort((a, b) => Number(planned.has(b.merchant_id)) - Number(planned.has(a.merchant_id)));
  return `<div class="shops">${sorted.map(p => `<span class="chip${planned.has(p.merchant_id) ? " plan" : ""}" title="${esc(p.legal_name ?? p.name)} · ${esc(formatIban(p.iban))}">${esc(p.name)}</span>`).join("")}</div>
${planned.size && m.payees.length > planned.size ? `<p class="small" style="margin:6px 0 0">Highlighted: planned. The others are allowed as fallbacks, in case a shop can't take the order.</p>` : ""}`;
}

// ---------- Agora: choose your bank ----------

/** Wording for the one-payment "Pay with Agora" button on a shop's own checkout (demo/extension), instead of an assistant's task. */
export interface ChooserWords { label: string; amount: string; fee: string; to: string; fine: string; note: string }

export function mandateChooserPage(am: AgoraMandate, words?: ChooserWords) {
  const banks = paymentsConfig().banks.filter(b => b.kind === "sandbox");
  const selected = banks.some(b => b.id === am.bank_id) ? am.bank_id : banks[0]?.id;
  const limit = am.kind === "task" ? am.max_total_gel ?? 0 : am.period?.max_gel ?? 0;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Approve at your bank · Demo</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#1c1933;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.wrap{max-width:430px;min-height:100dvh;margin:auto;background:#fff}.notice{background:#fff3cd;color:#604400;text-align:center;font-weight:700;font-size:10px;padding:5px}.top{height:95px;background:#180637;color:white;padding:22px 24px;display:flex;align-items:flex-start;gap:10px}.mark{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#fff;color:#180637;font-weight:800}.top strong{padding-top:9px}.sheet{background:#fff;border-radius:28px 28px 0 0;margin-top:-28px;padding:34px 26px 24px;min-height:calc(100dvh - 90px)}.label{text-align:center;color:#777;font-size:12px}.amount{text-align:center;font-size:34px;margin:4px 0 6px}.fee{text-align:center;color:#9488eb;font-size:12px;margin:0}.to{text-align:center;color:#888;font-size:11px;margin:10px 0 22px}ul{list-style:none;padding:0;margin:0 0 22px;border:1px solid #ece9f7;border-radius:12px}li{padding:9px 12px;font-size:12px;border-bottom:1px solid #f1eff8;display:flex;gap:8px}li:last-child{border:0}li::before{content:"✓";color:#7161f5;font-weight:700}fieldset{border:0;margin:0 0 16px;padding:0;min-width:0}legend{font-size:12px;color:#777;padding:0;margin-bottom:10px}.banks{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bank{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:18px 10px 14px;border:1.5px solid #e6e4f2;border-radius:14px;cursor:pointer;text-align:center;font-size:13px;font-weight:600;color:#222;background:#fff;transition:border-color .15s,box-shadow .15s}.bank input{position:absolute;opacity:0;pointer-events:none}.bank:has(input:checked){border-color:#7161f5;box-shadow:0 0 0 3px rgba(113,97,245,.15)}.bank:has(input:focus-visible){outline:2px solid #7161f5;outline-offset:2px}.tick{position:absolute;top:8px;right:8px;width:18px;height:18px;border-radius:50%;border:1.5px solid #d6d3ea;display:grid;place-items:center;font-size:11px;line-height:1;color:transparent}.bank:has(input:checked) .tick{background:#7161f5;border-color:#7161f5;color:#fff}.logo-tile{width:44px;height:44px;display:grid;place-items:center;line-height:0}.tag{font-size:10px;font-weight:500;color:#9a96b5}button{width:100%;border:0;border-radius:9px;background:#7161f5;color:#fff;padding:13px;font:14px system-ui;cursor:pointer}.fine{text-align:center;font-size:11px;color:#999;margin:14px auto;max-width:300px}details{margin:30px 0 24px;color:#777;font-size:12px}details p{margin:6px 0}.q{font-style:italic;color:#555}.brand-note{text-align:center;font-size:10px;color:#aaa;margin-top:50px}
@media (min-width:760px){body{background:#f1eff8}.wrap{max-width:900px;min-height:0;margin:40px auto;border-radius:24px;overflow:hidden;box-shadow:0 20px 60px rgba(24,6,55,.14)}.top{height:112px;padding:26px 48px}.sheet{display:grid;grid-template-columns:1fr 1.1fr;column-gap:56px;align-content:start;min-height:0;padding:44px 48px 32px}.left{grid-column:1}.label,.amount,.fee,.to{text-align:left}.amount{font-size:42px}form{grid-column:2;grid-row:1/span 2}.fine{grid-column:2;text-align:left;max-width:none;margin:12px 0 0}.brand-note{grid-column:1/-1;margin-top:30px}}
</style></head><body><main class="wrap"><div class="notice">DEMO · simulated bank · no real money</div><header class="top"><div class="mark">A</div><strong>Agora</strong></header><section class="sheet"><div class="left"><div class="label">${esc(words?.label ?? "Your assistant may spend")}</div><div class="amount">${esc(words?.amount ?? "up to " + gel(limit))}</div><p class="fee">${esc(words?.fee ?? (am.kind === "task" ? `in at most ${am.max_payments} payment${am.max_payments === 1 ? "" : "s"}, until ${tbilisiTime(am.valid_until)}` : `a ${am.period?.unit}, until you stop it`))}</p><p class="to">${esc(words?.to ?? `${am.categories.map(catWord).join(", ")} · ${am.payees.length} verified shops`)}</p>
<ul>${mandateRules(am).map(r => `<li>${esc(r)}</li>`).join("")}</ul>
<details><summary>${words ? "What you're paying for" : "What you asked for"}</summary>${am.user_request ? `<p class="q">“${esc(am.user_request)}”</p>` : ""}${am.planned_items.map(p => `<p>${p.quantity} × ${esc(p.title)} · ${esc(p.merchant)} · ${gel(p.unit_price * p.quantity)}</p>`).join("")}</details></div>
<form method="post"><fieldset><legend>Approve once at your bank</legend><div class="banks">${banks.map(b => {
    const [title, tag] = b.name.split(" · ");
    return `<label class="bank"><input type="radio" name="bank" value="${esc(b.id)}"${b.id === selected ? " checked" : ""}><span class="tick" aria-hidden="true">✓</span><span class="logo-tile" aria-hidden="true">${bankLogo(b.id, 40)}</span><span>${esc(title)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</label>`;
  }).join("")}</div></fieldset><button>Continue to your bank</button></form>
<p class="fine">${esc(words?.fine ?? "Your bank shows these rules, you confirm with Face ID, and your assistant pays each shop under them. Demo: no real bank, no real money.")}</p><div class="brand-note">${esc(words?.note ?? "AGENT PAYMENTS · MANDATE · DEMO")}</div></section></main></body></html>`;
}

export function mandateDonePage(am: AgoraMandate) {
  const ok = am.status === "active" || am.status === "completed" || am.status === "paused";
  const waiting = am.status === "awaiting_authorisation" || am.status === "awaiting_bank";
  // Approved (or declined): the chat card has seen it already and carried on, so this tab closes itself.
  // Browsers allow that for a tab with one history entry, which is how the bank screens keep it; where
  // they don't, the page says the chat has moved on.
  const closeTab = `<p class="big" id="back">${ok ? "Taking you back to the chat…" : "You can go back to the chat."}</p><script>setTimeout(()=>{window.close();setTimeout(()=>{const b=document.getElementById("back");if(b)b.textContent=${JSON.stringify(ok ? "Done. Your chat has already moved on: you can close this tab." : "You can close this tab and go back to the chat.")}},500)},${ok ? 1800 : 3500})</script>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">${waiting ? `<meta http-equiv="refresh" content="3">` : ""}<title>${ok ? "Approved" : "Mandate"} · Agora · Demo</title><style>body{margin:0;font:14px system-ui;text-align:center;color:#191735;background:#fff}.notice{background:#fff3cd;color:#604400;padding:6px;font-size:10px;font-weight:700;margin:0 -22px}.receipt{max-width:430px;margin:auto;min-height:100dvh;padding:0 22px;overflow:hidden}.check{display:grid;place-items:center;width:70px;height:70px;margin:110px auto 26px;border-radius:50%;background:${ok ? "#83c63f" : waiting ? "#c9c4ef" : "#e46b61"};color:white;font-size:38px}h1{font-size:18px;margin:0 0 8px}p{color:#888;font-size:13px;margin:6px 0}.big{color:#191735;font-size:15px;font-weight:600;margin-top:18px}a{color:#7161f5}@media (min-width:760px){body{background:#f1eff8}.receipt{max-width:760px;min-height:0;margin:40px auto;padding:0 40px 64px;background:#fff;border-radius:24px;box-shadow:0 20px 60px rgba(24,6,55,.14)}.notice{margin:0 -40px}.check{margin:72px auto 26px;width:84px;height:84px;font-size:46px}h1{font-size:22px}}</style></head><body><main class="receipt"><div class="notice">DEMO · simulated bank · no real money</div>
${ok ? `<div class="check">✓</div><h1>Approved at ${esc(bankName(am.bank_id))}</h1><p>Mandate ${esc(am.bank_mandate_id ?? am.id)} · ${esc(mandateRules(am)[0])}</p><p>Until ${esc(tbilisiTime(am.valid_until))}</p>${closeTab}<p>Your assistant now finds and pays within these limits. You'll see every payment in your bank app, and can pause or stop it there any time.</p>`
  : waiting ? `<div class="check">…</div><h1>Waiting for your bank</h1><p>Approve the request in your bank. This page updates by itself.</p><p><a href="/mandate/${esc(am.id)}">Open your bank again</a></p>`
  : am.status === "expired" && !(am.bank_mandate_id && getMandate(am.bank_mandate_id)?.authorised_at)
    ? `<div class="check">×</div><h1>This request has ended</h1><p>Its time ran out (${esc(tbilisiTime(am.valid_until))}, Tbilisi time) before it was approved. Nothing was paid.</p><p class="big">Go back to the chat and ask your assistant for a new one, with a later time.</p>`
  : am.status === "expired"
    ? `<div class="check">×</div><h1>This mandate has ended</h1><p>Its time ran out (${esc(tbilisiTime(am.valid_until))}, Tbilisi time). Nothing more can be paid under it; payments already made stay paid.</p><p class="big">Go back to the chat if you need anything else.</p>`
  : `<div class="check">×</div><h1>Not approved</h1><p>The mandate is ${esc(am.status)}. Nothing can be paid under it.</p>${closeTab}`}
</main></body></html>`;
}

// ---------- The bank: consent, Face ID ----------

function accountSelect(accounts: { name: string; iban: string; balance: number }[], chosen?: string) {
  const first = chosen ?? accounts.find(a => a.balance > 0)?.iban;
  return `<select name="account" aria-label="Your account">${accounts.map(a => `<option value="${esc(a.iban)}"${a.iban === first ? " selected" : ""}>${esc(a.name)} · ${gel(a.balance)} · ••${esc(a.iban.slice(-4))}</option>`).join("")}</select>`;
}

const accountsNow = (s: State = load()) => buyerAccounts().map(b => ({ ...b, balance: s.accounts[b.iban]?.balance ?? b.balance }));

// Posts a form without adding a history entry, then replaces the page with where the bank sends the
// buyer (Agora's done page), so the done page may close the tab. An error page replaces this one.
const SAME_TAB = (m: Mandate) => `<script>
async function post(form,data){
  try{
    const r=await fetch(location.pathname,{method:"POST",redirect:"manual",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data||new FormData(form)).toString()});
    if(r.type==="opaqueredirect"||(r.status>=300&&r.status<400)){location.replace(${JSON.stringify(m.return_url ?? `/sandbox-bank/app?bank=${m.bank_id}`).replace(/</g, "\\u003c")});return}
    const t=await r.text();document.open();document.write(t);document.close();
  }catch{form.submit()}
}
</script>`;

export function consentPage(m: Mandate, step: string | null, error?: string, account?: string, onBehalf = "On behalf of your shopping assistant.") {
  const bog = isBog(m.bank_id);
  if (step !== "review" && step !== "faceid" && !error) {
    // The bank's first screen: no button, a short loading bar, then on by itself (as in demo-pages.ts).
    return shell(m.bank_id, "Agent payments", `<section class="intro"><div>${bankLogo(m.bank_id, 46)}</div><h1>Agent payments</h1><p>${esc(m.initiator.name)} asks for permission to pay shops for you, within limits you set. Review them on the next screen.</p><div class="loading" role="status"><div class="progress"><span></span></div><p>Opening the request…</p></div></section><script>setTimeout(()=>location.replace("?step=review"),1900)</script>`, `<meta http-equiv="refresh" content="4;url=?step=review">`);
  }
  if (step === "faceid" && account) {
    return shell(m.bank_id, "Face ID", `<section class="face"><div class="scan" aria-hidden="true"><svg viewBox="0 0 120 120" fill="none" stroke="${bog ? "#fff" : "#191d22"}" stroke-width="4" stroke-linecap="round"><path d="M8 34V20a12 12 0 0 1 12-12h14M86 8h14a12 12 0 0 1 12 12v14M112 86v14a12 12 0 0 1-12 12H86M34 112H20a12 12 0 0 1-12-12V86"/><g class="face-line"><path d="M42 44v8M78 44v8M60 46v18h-5M46 82c8 7 20 7 28 0"/></g><g class="ok-mark" stroke="${bog ? "#ff9f00" : "#00adee"}" stroke-width="6"><path d="M38 62l15 15 30-32"/></g></svg><div class="beam"></div></div><b>Face ID</b><p>Confirming it's you (simulated in this demo)</p>
<form method="post" id="ok"><input type="hidden" name="action" value="approve"><input type="hidden" name="account" value="${esc(account)}"><noscript><button class="primary">Continue</button></noscript></form></section><script>setTimeout(()=>post(document.getElementById("ok")),2900)</script>${SAME_TAB(m)}`);
  }
  const task = m.kind === "task", reg = mandatesConfig().initiator.registration;
  const unit = m.period ? m.period.unit[0].toUpperCase() + m.period.unit.slice(1) : "";
  const vrp: [string, string, string][] = [
    ["Initiated by", `${m.initiator.name} · payment initiation provider`, `Initiator (PISP)${reg ? " · " + reg : ""}`],
    ["Type", task ? "Commercial VRP · one purchase" : "Commercial VRP · recurring", "VRPType"],
    ["Valid from", tbilisiTime(m.created_at), "ValidFromDateTime"],
    ["Valid until", tbilisiTime(m.valid_until), "ValidToDateTime"],
    ["Max per payment", gel(m.max_per_payment_gel), "MaximumIndividualAmount"],
    ["Total limit", task ? `${gel(m.max_total_gel ?? 0)} for the whole mandate` : `${gel(m.period!.max_gel)} a ${m.period!.unit}`, task ? "PeriodicLimits · PeriodAlignment Consent" : `PeriodicLimits · PeriodType ${unit} · Calendar`],
    ["Currency", "GEL", "Currency"],
    ["Reference", m.agora_mandate_id ?? m.id, "RemittanceInformation.Reference"],
    ["Confirm with", "Face ID", "PSUAuthenticationMethods (SCA)"],
  ];
  const alcohol = m.categories.some(c => c === "wine" || c === "spirits");
  const also = [
    ...(m.categories.some(c => c !== "other") ? [`Only ${m.categories.map(catWord).join(", ")}`] : []),
    `At most ${m.max_payments} payment${m.max_payments === 1 ? "" : "s"}`,
    ...(alcohol ? ["The account holder is 18 or older (alcohol)"] : []),
    "You can pause or stop it any time in the app",
  ];
  const content = `${topBar(m.bank_id, "Agent payments", `<form method="post" class="decline" style="margin:0"><button class="close" name="action" value="decline" aria-label="Decline" style="color:${bog ? "#fff" : "#00adee"}">×</button></form>`)}
<div class="body"><div class="sheet"><div class="cols"><div>
<h1>Approve a payment mandate</h1>
<p class="lead">${esc(m.initiator.name)} asks to pay shops from your account for you, only within the limits below. ${esc(bankName(m.bank_id))} checks every payment against them. ${esc(onBehalf)}</p>
${m.user_request ? `<div class="quote">You asked: “${esc(m.user_request)}”</div>` : ""}
<h2>The mandate<span class="fc">commercial VRP consent</span></h2>
<div class="vrp">${vrp.map(([k, v, c]) => `<div class="r"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span><span class="c">${esc(c)}</span></div>`).join("")}</div>
<h2>Also checked by your bank</h2><ul class="rules">${also.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
</div><div>
<h2 style="margin-top:0">Pay to: ${m.payees.length === 1 ? esc(m.payees[0].name) : `${m.payees.length} verified shops`}<span class="fc">CreditorAccount</span></h2>${shopChips(m)}
${m.planned_items.length ? `<h2>Planned purchases</h2>${plannedTable(m)}` : ""}
<form method="post" id="consent"><h2>Pay from<span class="fc">DebtorAccount</span></h2>${accountSelect(accountsNow(), account)}
<div class="note">Each payment goes from your account straight to the shop's own account. ${esc(m.initiator.name)} never holds your money and never sees your login.</div>
${error ? `<p class="error">${esc(error)}</p>` : ""}
<button class="primary" name="action" value="confirm">Confirm with Face ID</button></form>
<form method="post" class="decline"><button class="ghost" name="action" value="decline">Decline</button></form>
</div></div></div></div>
<script>
document.getElementById("consent").addEventListener("submit",e=>{e.preventDefault();location.replace("?step=faceid&account="+encodeURIComponent(e.target.querySelector("select").value))});
document.querySelectorAll("form.decline").forEach(f=>f.addEventListener("submit",e=>{e.preventDefault();const b=new FormData();b.set("action","decline");post(f,b)}));
</script>${SAME_TAB(m)}`;
  return shell(m.bank_id, "Agent payments", content);
}

// ---------- The bank app ----------

const STATUS_WORD: Record<string, string> = { active: "Active", paused: "Paused", revoked: "Revoked", expired: "Ended", completed: "Done", rejected: "Declined", awaiting_authorisation: "Waiting" };
const statusPill = (st: string) => `<span class="status st-${esc(st)}">${esc(STATUS_WORD[st] ?? st)}</span>`;

function appUrl(bankId: string, iban: string, extra = "") { return `/sandbox-bank/app?bank=${encodeURIComponent(bankId)}&account=${encodeURIComponent(iban)}${extra}`; }

function mandateCard(m: Mandate, bankId: string, iban: string) {
  const lim = m.kind === "task" ? m.max_total_gel ?? 0 : m.period!.max_gel;
  const left = remaining(m);
  const spent = Math.max(0, lim - left.budget_left);
  return `<a class="card" href="/sandbox-bank/app/mandates/${esc(m.id)}?bank=${esc(bankId)}&account=${esc(iban)}"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(m.initiator.name)} · ${esc(m.categories.map(catWord).join(", "))}</b>${statusPill(m.status)}</div>
<div class="bar-meter"><span style="width:${Math.min(100, Math.round(spent / (lim || 1) * 100))}%"></span></div>
<div class="small">${gel(spent)} of ${gel(lim)}${m.kind === "standing" ? " this " + m.period!.unit : ""} · ${m.payments_count}/${m.max_payments} payments · ${["active", "paused"].includes(m.status) ? "until " + esc(tbilisiTime(m.valid_until)) : esc(STATUS_WORD[m.status] ?? m.status)} · ${esc(m.id)}</div></a>`;
}

function feedHtml(ns: ReturnType<typeof notificationsFor>, limit = 30) {
  if (!ns.length) return `<p class="small">No notifications yet.</p>`;
  const icon = { paid: "₾", blocked: "!", refund: "↺", mandate: "✓" } as Record<string, string>;
  return ns.slice(0, limit).map(n => `<div class="n ${esc(n.kind)}" data-at="${esc(n.at)}"><span class="ic">${icon[n.kind] ?? "•"}</span><div><b style="font-size:12px">${esc(n.title)}</b><div style="font-size:12px">${esc(n.text)}</div><div class="small">${esc(tbilisiTime(n.at))}</div></div></div>`).join("");
}

const LIVE_FEED = (url: string) => `<script>
(()=>{const box=document.getElementById("feed");if(!box)return;let last=(box.querySelector(".n")||{}).dataset?.at||"";
setInterval(async()=>{try{const r=await fetch(${JSON.stringify(url)}+"&after="+encodeURIComponent(last));const h=await r.text();if(h.trim()){const t=document.createElement("div");t.innerHTML=h;const ns=[...t.children];ns.reverse().forEach(n=>{n.classList.add("fresh");box.prepend(n)});last=ns[0].dataset.at||last;const p=box.querySelector("p.small");if(p)p.remove();if(document.getElementById("mandates"))fetch(location.href).then(r=>r.text()).then(x=>{const d=new DOMParser().parseFromString(x,"text/html");const a=d.getElementById("mandates");if(a)document.getElementById("mandates").replaceWith(a)})}}catch{}},1500)})();
</script>`;

export function bankAppPage(bankId: string, iban: string, tab: string) {
  const s = load();
  const acct = accountsNow(s).find(a => a.iban === iban) ?? accountsNow(s)[0];
  // Both demo banks share the test accounts: each app shows only its own mandates and notifications.
  const ms = mandatesFor(acct.iban).filter(m => m.bank_id === bankId);
  const ns = notificationsFor(acct.iban).filter(n => n.bank_id === bankId);
  const tabs = `<div class="tabs"><a class="${tab === "home" ? "on" : ""}" href="${appUrl(bankId, acct.iban)}">Agent payments</a><a class="${tab === "notifications" ? "on" : ""}" href="${appUrl(bankId, acct.iban, "&tab=notifications")}">Notifications</a><a class="${tab === "demo" ? "on" : ""}" href="${appUrl(bankId, acct.iban, "&tab=demo")}">Demo</a></div>`;
  const switcher = `<form method="get" style="margin:0 0 12px"><input type="hidden" name="bank" value="${esc(bankId)}"><input type="hidden" name="tab" value="${esc(tab)}"><select name="account" onchange="this.form.submit()" aria-label="Account">${accountsNow(s).map(a => `<option value="${esc(a.iban)}"${a.iban === acct.iban ? " selected" : ""}>${esc(a.name)} · ${gel(a.balance)}</option>`).join("")}</select></form>`;
  let main = "";
  if (tab === "notifications") main = `<div class="sheet feed" id="feed">${feedHtml(ns, 60)}</div>`;
  else if (tab === "demo") {
    const declines = s.demo.decline_next;
    const shops = registry().filter(isVerified);
    main = `<div class="sheet"><h1>Demo controls</h1><p class="small">For recording the demo. A real bank has none of these.</p>
<h2>Decline the next payment to a shop</h2><form method="post" action="/sandbox-bank/app/demo"><input type="hidden" name="back" value="${esc(appUrl(bankId, acct.iban, "&tab=demo"))}"><select name="merchant">${shops.map(r => `<option value="${esc(r.merchant_id)}">${esc(r.name)}</option>`).join("")}</select><button class="primary" name="action" value="decline_next">Decline its next payment</button></form>
${declines.length ? `<p class="small">Will decline next: ${esc(declines.map(id => registry().find(r => r.merchant_id === id)?.name ?? id).join(", "))}</p><form method="post" action="/sandbox-bank/app/demo"><input type="hidden" name="back" value="${esc(appUrl(bankId, acct.iban, "&tab=demo"))}"><button class="ghost" name="action" value="clear">Clear</button></form>` : ""}
<h2>Start over</h2><form method="post" action="/sandbox-bank/reset"><button class="btn danger">Start over: original balances, no mandates, no payments</button></form></div>`;
  } else {
    main = `<div class="app-cols"><div><div class="sheet" id="mandates"><div style="display:flex;justify-content:space-between;align-items:center"><h1 style="margin:0">Agent payments</h1><a class="small" href="/sandbox-bank/app/new?bank=${esc(bankId)}&account=${esc(acct.iban)}">+ New standing mandate</a></div><p class="small" style="margin:4px 0 12px">Assistants that may pay shops for you, and within what.</p>
${ms.length ? ms.map(m => mandateCard(m, bankId, acct.iban)).join("") : `<p class="small">None yet. When an assistant asks, you approve it here once.</p>`}</div></div>
<div><div class="sheet feed"><h2 style="margin-top:0">Notifications</h2><div id="feed">${feedHtml(ns, 8)}</div></div></div></div>`;
  }
  return shell(bankId, "Agent payments", `${topBar(bankId, bankName(bankId), `${esc(acct.name)} · ${gel(acct.balance)}`)}<div class="body">${switcher}${tabs}${main}</div>${tab !== "demo" ? LIVE_FEED(`/sandbox-bank/app/feed?bank=${bankId}&account=${encodeURIComponent(acct.iban)}`) : ""}`);
}

export function bankMandatePage(m: Mandate, bankId: string, iban: string, flash?: string) {
  const s = load();
  const pays = Object.values(s.mandate_payments).filter(p => p.mandate_id === m.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const lim = m.kind === "task" ? m.max_total_gel ?? 0 : m.period!.max_gel;
  const left = remaining(m, s);
  const act = (action: string, label: string, cls = "btn") => `<form method="post" action="/sandbox-bank/app/mandates/${esc(m.id)}"><input type="hidden" name="back" value="${esc(`/sandbox-bank/app/mandates/${m.id}?bank=${bankId}&account=${iban}`)}"><button class="${cls}" name="action" value="${action}">${label}</button></form>`;
  const body = `${topBar(bankId, "Mandate " + m.id, statusPill(m.status), appUrl(bankId, iban))}<div class="body"><div class="app-cols"><div><div class="sheet">
${flash ? `<p class="error" style="color:#1f7a4d;margin:0 0 10px">${esc(flash)}</p>` : ""}
<h1>${esc(m.initiator.name)} · ${esc(m.categories.map(catWord).join(", "))}</h1>
<div class="bar-meter"><span style="width:${Math.min(100, Math.round((lim - left.budget_left) / (lim || 1) * 100))}%"></span></div>
<div class="small">${gel(Math.max(0, lim - left.budget_left))} spent of ${gel(lim)} · ${gel(Math.max(0, left.budget_left))} left · ${m.payments_count}/${m.max_payments} payments · until ${esc(tbilisiTime(m.valid_until))}</div>
${m.status === "active" || m.status === "paused" ? `<div class="actions">${m.status === "active" ? act("pause", "Pause") : act("resume", "Resume")}${act("revoke", "Revoke", "btn danger")}</div>` : ""}
${m.user_request ? `<div class="quote">“${esc(m.user_request)}”</div>` : ""}
<h2>Rules</h2>${rulesFor(m)}<h2>Shops (${m.payees.length})</h2>${shopChips(m)}</div></div>
<div><div class="sheet"><h2 style="margin-top:0">Purchases</h2>${pays.length ? pays.map(p => `<div class="card" style="cursor:default"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(p.payee.name)}</b><b style="color:${p.status === "rejected" ? "#b3261e" : "#191d22"}">${p.status === "rejected" ? "Blocked" : "−" + gel(p.amount)}</b></div>
${p.status === "rejected" ? `<div class="small" style="color:#b3261e">${esc(p.code ?? "")}: ${esc(p.reason ?? "")}</div>` : ""}
<table class="items">${p.items.map(i => `<tr><td>${i.quantity} × ${esc(i.title)} <span class="chip">${esc(catWord(i.category))}</span></td><td class="r">${gel(i.line_total)}</td></tr>`).join("")}${p.delivery_gel ? `<tr><td>Delivery</td><td class="r">${gel(p.delivery_gel)}</td></tr>` : ""}</table>
<div class="small">${esc(tbilisiTime(p.created_at))} · ${esc(p.order_id)}${p.bank_reference ? " · ref " + esc(p.bank_reference) : ""}${p.verified_live_at ? " · price checked " + esc(tbilisiTime(p.verified_live_at)) : ""}</div>
${p.refunds.map(r => `<div class="small" style="color:#00739e">↺ Refund ${gel(r.amount)} · ${esc(tbilisiTime(r.at))} · ${esc(r.reason)}</div>`).join("")}</div>`).join("") : `<p class="small">No purchases yet.</p>`}
<p class="small">Item categories are declared by ${esc(m.initiator.name)}; the shop, its account, the amount and the time are checked by the bank.</p></div></div></div></div>`;
  return shell(bankId, "Mandate " + m.id, body);
}

export function newStandingPage(bankId: string, iban: string, error?: string) {
  const shops = registry().filter(isVerified);
  const body = `${topBar(bankId, "New standing mandate", "", appUrl(bankId, iban))}<div class="body"><div class="sheet"><h1>Let an assistant pay regularly</h1><p class="small">For example flowers every Friday. Set up here in the app, so it can be bigger than a chat may ask for.</p>
${error ? `<p class="error">${esc(error)}</p>` : ""}
<form method="post" action="/sandbox-bank/app/new"><input type="hidden" name="bank" value="${esc(bankId)}"><input type="hidden" name="account" value="${esc(iban)}">
<label class="f">What<select name="category">${["flowers", "wine", "sweets", "books"].map(c => `<option value="${c}">${esc(catWord(c))}</option>`).join("")}</select></label>
<label class="f">Shop<select name="merchant">${shops.map(r => `<option value="${esc(r.merchant_id)}">${esc(r.name)} (${esc(catWord(r.sector))})</option>`).join("")}</select></label>
<label class="f">Up to (₾)<input name="max_gel" type="number" min="1" step="1" value="120" required></label>
<label class="f">Every<select name="unit"><option value="week">week</option><option value="month">month</option></select></label>
<label class="f">Payments per period<input name="max_payments" type="number" min="1" max="10" value="1"></label>
<label class="f">Until<input name="until" type="date" value="${new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10)}"></label>
<button class="primary">Confirm with Face ID</button></form></div></div>`;
  return shell(bankId, "New standing mandate", body);
}

// ---------- Routes ----------

const html = (res: ServerResponse, status: number, body: string) => { res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "SAMEORIGIN", "referrer-policy": "no-referrer" }); res.end(body); };
const redirect = (res: ServerResponse, to: string) => { res.writeHead(303, { location: to, "cache-control": "no-store" }); res.end(); };
const safeBack = (b: string | null, fallback: string) => b && b.startsWith("/sandbox-bank/") ? b : fallback;

/** Answers the bank's mandate screens and app (/sandbox-bank/mandates/…, /sandbox-bank/app…); false for anything else. */
export async function handleMandateScreens(req: IncomingMessage, res: ServerResponse, url: URL, path: string, readBody: () => Promise<string>): Promise<boolean> {
  let m = path.match(/^\/sandbox-bank\/mandates\/((?:BOG|TBC)-AG-\d{4})$/);
  if (m) {
    const mandate = getMandate(m[1]);
    if (!mandate) { html(res, 404, shell("tbc-demo", "Not found", `${topBar("tbc-demo", "Agent payments")}<div class="body"><div class="sheet"><h1>This request is old or wrong</h1><p>Go back to the chat and ask again.</p></div></div>`)); return true; }
    const back = mandate.return_url ?? `/sandbox-bank/app?bank=${mandate.bank_id}`;
    if (req.method === "POST") {
      const f = new URLSearchParams(await readBody());
      const action = f.get("action");
      if (action === "decline") { authoriseMandate(mandate.id, "decline", ""); redirect(res, back); return true; }
      if (action === "confirm") {
        const acct = accountsNow().find(a => a.iban === f.get("account"));
        if (!acct) { html(res, 400, consentPage(mandate, "review", "Choose one of your accounts.")); return true; }
        redirect(res, `/sandbox-bank/mandates/${mandate.id}?step=faceid&account=${encodeURIComponent(acct.iban)}`); return true;
      }
      try { authoriseMandate(mandate.id, "approve", f.get("account") ?? ""); }
      catch (e) { if (e instanceof MandateError) { html(res, 400, consentPage(mandate, "review", e.message)); return true; } throw e; }
      redirect(res, back); return true;
    }
    if (mandate.status !== "awaiting_authorisation") { redirect(res, back); return true; }
    html(res, 200, consentPage(mandate, url.searchParams.get("step"), undefined, url.searchParams.get("account") ?? undefined));
    return true;
  }

  if (!path.startsWith("/sandbox-bank/app")) return false;
  const bankId = url.searchParams.get("bank") === "bog-demo" ? "bog-demo" : "tbc-demo";
  const firstAcct = buyerAccounts()[0]?.iban ?? "";
  const iban = url.searchParams.get("account") || firstAcct;

  if (path === "/sandbox-bank/app" && req.method === "GET") { html(res, 200, bankAppPage(bankId, iban, url.searchParams.get("tab") ?? "home")); return true; }
  if (path === "/sandbox-bank/app/feed" && req.method === "GET") {
    const after = url.searchParams.get("after") || undefined;
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(after ? feedHtml(notificationsFor(iban, after).filter(n => n.bank_id === bankId), 20) : "");
    return true;
  }
  if (path === "/sandbox-bank/app/demo" && req.method === "POST") {
    const f = new URLSearchParams(await readBody());
    if (f.get("action") === "decline_next" && f.get("merchant")) declineNext(f.get("merchant")!);
    if (f.get("action") === "clear") clearDeclines();
    redirect(res, safeBack(f.get("back"), "/sandbox-bank/app")); return true;
  }
  if (path === "/sandbox-bank/app/new") {
    if (req.method === "GET") { html(res, 200, newStandingPage(bankId, iban)); return true; }
    const f = new URLSearchParams(await readBody());
    const reg = registry().find(r => r.merchant_id === f.get("merchant") && isVerified(r));
    const bid = f.get("bank") === "bog-demo" ? "bog-demo" : "tbc-demo", acct = f.get("account") || firstAcct;
    try {
      if (!reg) throw new MandateError(400, "FORMAT_ERROR", "Choose a shop.");
      const until = new Date(String(f.get("until") ?? "") + "T23:59:00+04:00");
      const cfg = mandatesConfig();
      const r = createMandate({ kind: "standing", initiator: { id: cfg.initiator.id, name: cfg.initiator.name }, payees: [payeeOf(reg)], categories: [f.get("category") ?? reg.sector],
        max_per_payment_gel: Number(f.get("max_gel")), period: { unit: f.get("unit") === "month" ? "month" : "week", max_gel: Number(f.get("max_gel")) }, max_payments: Number(f.get("max_payments") || 1),
        valid_until: until.toISOString(), user_request: `Set up in the bank app: ${catWord(f.get("category") ?? reg.sector)} from ${reg.name}`, return_url: `/sandbox-bank/app?bank=${bid}&account=${acct}`, callback_url: `${publicBase()}/agora/callbacks/bank` }, bid);
      redirect(res, `/sandbox-bank/mandates/${r.mandateId}?step=review&account=${encodeURIComponent(acct)}`);
    } catch (e) { if (e instanceof MandateError) { html(res, 400, newStandingPage(bid, acct, e.message)); return true; } throw e; }
    return true;
  }
  m = path.match(/^\/sandbox-bank\/app\/mandates\/((?:BOG|TBC)-AG-\d{4})$/);
  if (m) {
    const mandate = getMandate(m[1]);
    if (!mandate) { html(res, 404, bankAppPage(bankId, iban, "home")); return true; }
    if (req.method === "POST") {
      const f = new URLSearchParams(await readBody());
      const action = f.get("action");
      if (action === "pause" || action === "resume" || action === "revoke") {
        try { setMandateState(mandate.id, action, "user"); } catch (e) { if (!(e instanceof MandateError)) throw e; }
      }
      redirect(res, safeBack(f.get("back"), `/sandbox-bank/app/mandates/${mandate.id}`)); return true;
    }
    html(res, 200, bankMandatePage(mandate, url.searchParams.get("bank") ? bankId : mandate.bank_id, mandate.debtor?.iban ?? iban));
    return true;
  }
  return false;
}

// ---------- Agora's side: /mandate/<id>, /mandate/<id>/done, the bank's callbacks ----------

/** Answers /mandate/… and POST /agora/callbacks/bank; false for anything else. */
export async function handleAgoraMandatePages(req: IncomingMessage, res: ServerResponse, url: URL, readBody: () => Promise<string>): Promise<boolean> {
  if (url.pathname === "/agora/callbacks/bank" && req.method === "POST") {
    const out = handleBankCallback(await readBody(), String(req.headers["x-bank-signature"] ?? ""));
    res.writeHead(out.status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(out.body));
    return true;
  }
  const m = url.pathname.match(/^\/mandate\/(AGM-[0-9A-F]{6}|(?:BOG|TBC)-AG-\d{4})(\/done)?\/?$/i);
  if (!m) return false;
  const found = findAgoraMandate(m[1]);
  if (!found) { html(res, 404, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found</title><body style="font:14px system-ui;text-align:center;padding:80px 20px"><h1 style="font-size:18px">This approval link is old or wrong</h1><p>Go back to the chat and ask your assistant again.</p></body>`); return true; }
  try {
    const { am } = await refreshAgora(found);
    if (m[2]) { html(res, 200, mandateDonePage(am)); return true; }
    // From the chat card's bank buttons: straight to that bank's consent screen (a redirect, no new history entry).
    const direct = req.method === "GET" ? url.searchParams.get("bank") : null;
    if (direct && (am.status === "awaiting_bank" || am.status === "awaiting_authorisation")) {
      const out = await beginMandateAtBank(am.id, direct);
      redirect(res, "done" in out ? `/mandate/${am.id}/done` : out.redirect); return true;
    }
    if (req.method === "POST") {
      const bank = new URLSearchParams(await readBody()).get("bank") ?? "";
      const out = await beginMandateAtBank(am.id, bank);
      redirect(res, "done" in out ? `/mandate/${am.id}/done` : out.redirect); return true;
    }
    if (am.status !== "awaiting_bank" && am.status !== "awaiting_authorisation") { redirect(res, `/mandate/${am.id}/done`); return true; }
    html(res, 200, mandateChooserPage(am));
  } catch (e: any) {
    console.error("mandate page:", e.message);
    html(res, 502, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Couldn't reach the bank</title><body style="font:14px system-ui;text-align:center;padding:80px 20px"><h1 style="font-size:18px">Couldn't reach the bank</h1><p>${esc(e.message)}</p><p><a href="/mandate/${esc(found.id)}">Try again</a></p></body>`);
  }
  return true;
}
