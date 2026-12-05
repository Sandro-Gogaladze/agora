"use client";

import { TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { sampleReport } from "@/content/merchants";
import { getProduct } from "@/content/shops";
import { fmt, t } from "@/i18n";
import { formatCompact, formatNumber } from "@/lib/format";

/** The merchant visibility report, as a product mock-up with sample numbers. */
export function ReportMock() {
  const r = t.merchants.benefits.report;
  const max = Math.max(...sampleReport.weekly);
  const first = sampleReport.weekly[0];
  const last = sampleReport.weekly[sampleReport.weekly.length - 1];

  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div>
          <p className="text-sm font-normal text-fg">{r.title}</p>
          <p className="text-[12px] text-fg-subtle">{r.range}</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 border-b border-line">
        {sampleReport.stats.map((s, i) => (
          <div key={s.id} className={`p-4 sm:p-5 ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line" : ""}`}>
            <dt className="text-[12px] text-fg-muted">{s.label}</dt>
            <dd className="mt-1.5 flex items-baseline gap-2">
              <span className="type-figure text-[1.75rem] leading-none text-fg">
                {s.unit ? `${s.value}${s.unit}` : formatNumber(s.value)}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] font-normal text-accent-text">
                <TrendingUp aria-hidden className="size-3" />+{s.change}
                {s.unit ?? "%"}
                <span className="sr-only"> {r.vsPrev}</span>
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="border-b border-line px-5 py-5">
        <p className="text-[12px] text-fg-muted">{r.chartLabel}</p>
        <div
          role="img"
          aria-label={fmt(r.chartSummary, { first: formatNumber(first), last: formatNumber(last) })}
          className="mt-4 flex h-32 items-end gap-2"
        >
          {sampleReport.weekly.map((v, i) => (
            <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 tabular-nums">
                {formatCompact(v)}
              </span>
              <motion.span
                className="w-full rounded-t-[5px] bg-accent"
                style={{ opacity: 0.35 + 0.65 * (i / (sampleReport.weekly.length - 1)) }}
                initial={{ height: 0 }}
                whileInView={{ height: `${(v / max) * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          ))}
        </div>
        <div aria-hidden className="mt-2 flex gap-2 text-center text-[10px] text-fg-subtle">
          {sampleReport.weekly.map((_, i) => (
            <span key={i} className="flex-1">
              {fmt(r.weekShort, { n: i + 1 })}
            </span>
          ))}
        </div>
      </div>

      <div>
        <div className="px-5 py-4">
          <p className="text-[12px] text-fg-muted">{r.topProducts}</p>
          <table className="mt-2 w-full text-[12px]">
            <thead className="sr-only">
              <tr>
                <th scope="col">{r.topProducts}</th>
                <th scope="col">{r.shown}</th>
                <th scope="col">{r.clicks}</th>
              </tr>
            </thead>
            <tbody>
              {sampleReport.topProducts.map((p) => (
                <tr key={p.productId} className="border-t border-line first:border-t-0">
                  <th scope="row" className="w-full max-w-0 truncate py-2 pr-3 text-left font-normal text-fg">
                    {getProduct(p.productId).name}
                  </th>
                  <td className="py-2 pl-3 text-right whitespace-nowrap text-fg-muted tabular-nums">{formatCompact(p.shown)}</td>
                  <td className="w-14 py-2 text-right text-fg tabular-nums">{formatNumber(p.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-5 py-4">
          <p className="text-[12px] text-fg-muted">{r.byAssistant}</p>
          <ul className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {sampleReport.byAssistant.map((a, i) => (
              <li key={a.name} className="text-[12px]">
                <div className="flex justify-between">
                  <span className="text-fg">{a.name}</span>
                  <span className="text-fg-muted tabular-nums">{a.share}%</span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
                  <motion.div
                    className="h-full rounded-full bg-accent"
                    style={{ opacity: 1 - i * 0.2 }}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${a.share}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: 0.2 + i * 0.08 }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
