// Agora concept demo, for recording on one laptop (load unpacked; see README.md). On the checkout of
// 8000vintages.ge (it agreed to the demo) and extra.ge (an example platform, shown as a concept) it adds
// "Pay with Agora (bank mandate)". The button walks through the payment screens on the local Agora server
// (choose your bank → the bank's consent with Face ID) and comes back to the shop with a "Paid via Agora"
// overlay. Nothing is sent to the shops and nothing is paid: it only changes this page, in this browser.
(() => {
  const AGORA = "http://localhost:8787";   // the local server: node src/shop/http.ts
  const host = location.hostname.replace(/^www\./, "");
  const num = (t) => { const m = String(t || "").replace(/\s/g, "").replace(",", ".").match(/\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
  const byText = (sel, re) => [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null && re.test(e.textContent.trim()));
  const valueNextTo = (label) => { const l = byText("span,div,p,li,dt,td,h3,h4", label); if (!l) return NaN; for (let n = l; n && n !== document.body; n = n.parentElement) { const v = num(n.textContent.replace(l.textContent, "")); if (v > 0) return v; } return NaN; };

  const SITES = {
    "8000vintages.ge": {
      shop: "8000vintages", name: "8000 Vintages", theme: "v8000",
      // CS-Cart's checkout: steps one to four; payment methods are in step four, "Billing Options".
      isCheckout: () => /checkout-checkout|dispatch=checkout\.checkout/.test(location.href),
      place: (box) => {
        const body = document.querySelector("#step_four_body:not(.hidden)");
        const list = body && (body.querySelector(".ty-payments-list") || body.querySelector(".ty-checkout__billing-tabs"));
        if (list) { list.prepend(box); return true; }
        const title = document.querySelector("#step_four > h3, [data-ct-checkout=billing_options] > h3");
        if (title) { title.after(box); return true; }
        return false;
      },
      total: () => valueNextTo(/^Total cost$|^ჯამი$/i),
      items: () => { const n = byText("span,div", /^\d+ Product\(s\)$/); return n ? `${n.textContent.trim()} from 8000 Vintages` : "Your 8000 Vintages order"; },
    },
    "extra.ge": {
      shop: "extra", name: "extra.ge (concept)", theme: "extra",
      // The basket's order summary ("შეკვეთის დეტალები"), under "continue to purchase"; on the checkout, the payment section if there is one.
      isCheckout: () => /^\/(basket|checkout)/.test(location.pathname),
      place: (box) => {
        const pay = byText("h1,h2,h3,h4,h5,h6,p,span", /^გადახდის (მეთოდი|ტიპი)|^გადახდა$/);
        if (pay) { pay.parentElement.after(box); return true; }
        const go = byText("button", /^ყიდვის გაგრძელება$/);
        if (go) { go.after(box); return true; }
        return false;
      },
      total: () => valueNextTo(/^სულ თანხა:?$/),
      items: () => "Your extra.ge basket",
    },
  };
  const site = SITES[host];
  if (!site) return;

  function button() {
    const box = document.createElement("div");
    box.className = `agora-x agora-x--${site.theme}`;
    box.dataset.agora = "1";
    box.innerHTML = `<button type="button" class="agora-x__btn"><span class="agora-x__mark">A</span><span class="agora-x__text"><b>Pay with Agora</b> <span>(bank mandate)</span></span></button>
<div class="agora-x__sub">Approve once at your bank; the shop is paid straight from your account. <span class="agora-x__tag">Agora concept</span></div>`;
    box.querySelector("button").addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const amount = site.total();
      const q = new URLSearchParams({ shop: site.shop, name: site.name, amount: String(amount > 0 ? amount : 0), items: site.items(), return: location.href.replace(/#.*$/, "") });
      if (!(amount > 0)) { alert("Agora concept demo: couldn't read the order total on this page."); return; }
      location.href = `${AGORA}/connect/pay?${q}`;
    });
    return box;
  }

  function ensure() {
    if (!site.isCheckout()) return;
    const have = document.querySelector("[data-agora]");
    if (have && document.body.contains(have)) return;
    site.place(button());
  }

  // Back from the bank: the confirmation.
  function overlay() {
    const h = location.hash;
    if (!h.startsWith("#agora-paid=") && h !== "#agora-declined") return;
    history.replaceState(null, "", location.href.replace(/#.*$/, ""));
    let p = {}; try { p = JSON.parse(decodeURIComponent(h.slice("#agora-paid=".length))); } catch {}
    const ok = h.startsWith("#agora-paid=");
    const o = document.createElement("div");
    o.className = `agora-ov agora-x--${site.theme}`;
    o.innerHTML = `<div class="agora-ov__card" role="dialog" aria-label="${ok ? "Paid via Agora" : "Not paid"}"><div class="agora-ov__check ${ok ? "" : "no"}">${ok ? "✓" : "×"}</div>
<h2>${ok ? "Paid via Agora" : "Not paid"}</h2>
${ok ? `<p class="agora-ov__amt">${Number(p.amount).toFixed(2)} ₾ to ${String(p.shop || site.name).replace(/[<>&]/g, "")}</p><p>Approved at ${String(p.bank || "your bank").replace(/[<>&]/g, "")} with Face ID · ref ${String(p.ref || "").replace(/[<>&]/g, "")}</p><p>Your order is placed: the shop has it, paid.</p>` : `<p>You declined at your bank. Nothing left your account.</p>`}
<p class="agora-ov__fine"><span class="agora-x__tag">Agora concept</span> Demo: sandbox bank, no real money, no real order.</p><button type="button" class="agora-ov__close">Close</button></div>`;
    o.querySelector(".agora-ov__close").onclick = () => o.remove();
    o.addEventListener("click", (e) => { if (e.target === o) o.remove(); });
    document.body.append(o);
  }

  overlay();
  ensure();
  // Both checkouts re-render parts of the page (CS-Cart's ajax steps, extra.ge's app): put the button back when they do.
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(ensure, 150); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", overlay);
})();
