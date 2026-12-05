"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";
import { AgentTile } from "@/components/assistants/AgentTile";
import { StepGuide } from "@/components/assistants/StepGuide";
import { CopyButton } from "@/components/ui/CopyButton";
import { Reveal } from "@/components/ui/Reveal";
import { Section, SectionHeader } from "@/components/ui/Section";
import { panelId, tabId, useTabKeyboard } from "@/components/ui/Tabs";
import { assistants } from "@/content/assistants";
import { CONNECTOR_URL } from "@/content/site";
import { t } from "@/i18n";

const PREFIX = "assistant";

export function ConnectAssistant() {
  const [active, setActive] = useState(assistants[0].id);
  const ids = assistants.map((a) => a.id);
  const { onKeyDown, register } = useTabKeyboard(ids, active, setActive);
  const assistant = assistants.find((a) => a.id === active) ?? assistants[0];

  return (
    <Section id="connect" labelledBy="connect-title" className="border-t border-line">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <SectionHeader id="connect-title" eyebrow={t.home.connect.eyebrow} title={t.home.connect.title} lead={t.home.connect.lead} />
        <Reveal className="w-full lg:w-[420px]">
          <p className="mb-2 flex items-center gap-2 text-[12px] font-normal text-fg-muted">
            <Link2 aria-hidden className="size-3.5" />
            <span id="connector-url-label">{t.home.connect.connectorUrl}</span>
          </p>
          <div className="flex items-center gap-2 rounded-[14px] border border-line-strong bg-surface p-1.5 pl-3.5">
            <code aria-labelledby="connector-url-label" className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg">
              {CONNECTOR_URL}
            </code>
            <CopyButton value={CONNECTOR_URL} label={t.home.connect.connectorUrl} text={t.common.copy} variant="primary" />
          </div>
        </Reveal>
      </div>

      <Reveal className="mt-10">
        <div
          role="tablist"
          aria-label={t.home.connect.pickerLabel}
          onKeyDown={onKeyDown}
          className="grid grid-cols-3 gap-2"
        >
          {assistants.map((a) => (
            <AgentTile
              key={a.id}
              assistant={a}
              selected={a.id === active}
              onSelect={() => setActive(a.id)}
              id={tabId(PREFIX, a.id)}
              controls={panelId(PREFIX, a.id)}
              tabRef={register(a.id)}
            />
          ))}
        </div>
      </Reveal>

      <div
        role="tabpanel"
        id={panelId(PREFIX, assistant.id)}
        aria-labelledby={tabId(PREFIX, assistant.id)}
        className="mt-2.5 rounded-[26px] border border-line bg-surface/40 p-3 sm:p-6 lg:p-8"
      >
        <StepGuide key={assistant.id} assistant={assistant} />
      </div>

    </Section>
  );
}
