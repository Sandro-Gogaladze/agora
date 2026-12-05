"use client";

import { ArrowRight, CircleCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { fmt, t } from "@/i18n";
import { cn } from "@/lib/cn";

type Intent = "call" | "signup";
type Values = { name: string; email: string; website: string; size: string; intent: Intent; message: string };
type Errors = Partial<Record<"name" | "email" | "website" | "size", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DOMAIN = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;

function validate(v: Values): Errors {
  const e: Errors = {};
  if (!v.name.trim()) e.name = t.merchants.form.errors.name;
  if (!EMAIL.test(v.email.trim())) e.email = t.merchants.form.errors.email;
  if (!DOMAIN.test(v.website.trim())) e.website = t.merchants.form.errors.website;
  if (!v.size) e.size = t.merchants.form.errors.size;
  return e;
}

const inputClass = (invalid: boolean) =>
  cn(
    "w-full rounded-[11px] border bg-bg px-3.5 text-[15px] text-fg placeholder:text-fg-subtle transition-[border-color,box-shadow] outline-none",
    "focus:border-accent-line focus:ring-4 focus:ring-accent-soft",
    invalid ? "border-accent" : "border-line-strong",
  );

function Field({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-normal text-fg">
        {label}
        {optional ? (
          <span className="font-normal text-fg-subtle"> ({t.merchants.form.optional})</span>
        ) : (
          <span aria-hidden className="text-accent-text"> *</span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-[12px] text-fg-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-[12px] font-normal text-fg">
          <span aria-hidden className="mr-1 inline-block size-1.5 -translate-y-px rounded-full bg-accent" />
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Merchant sign-up / book-a-call form. Front end only: it validates and shows a
 * success state. Nothing is sent anywhere.
 * To connect it later, replace the body of `onSubmit` with a call to your form service.
 */
export function MerchantForm() {
  const f = t.merchants.form;
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>({ name: "", email: "", website: "", size: "", intent: "call", message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState<Values | null>(null);
  const [touched, setTouched] = useState(false);

  const set = <K extends keyof Values>(k: K, v: Values[K]) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (touched) setErrors(validate(next));
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    const errs = validate(values);
    setErrors(errs);
    const firstInvalid = (["name", "email", "website", "size"] as const).find((k) => errs[k]);
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id(firstInvalid))}`)?.focus();
      return;
    }
    // Front end only: no network request. Hook up your backend or form service here.
    setSubmitted(values);
  }

  const errorCount = Object.keys(errors).length;
  const describedBy = (k: keyof Errors, hint = false) =>
    errors[k] ? `${id(k)}-error` : hint ? `${id(k)}-hint` : undefined;

  return (
    <div className="relative rounded-[24px] border border-line bg-surface p-5 shadow-card sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {submitted ? (
          <motion.div
            key="done"
            role="status"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex min-h-[420px] flex-col items-center justify-center text-center"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft">
              <CircleCheck aria-hidden className="size-7 text-accent" />
            </span>
            <h3 className="type-heading mt-6 text-fg">
              {fmt(f.success.title, { name: submitted.name.trim().split(/\s+/)[0] })}
            </h3>
            <p className="type-lead mt-3 max-w-sm text-fg-muted">
              {submitted.intent === "call"
                ? fmt(f.success.bodyCall, { email: submitted.email.trim() })
                : fmt(f.success.bodySignup, {
                    email: submitted.email.trim(),
                    website: submitted.website.trim().replace(/^https?:\/\//, ""),
                  })}
            </p>
            <Button
              variant="ghost"
              className="mt-6"
              onClick={() => {
                setSubmitted(null);
                setTouched(false);
                setErrors({});
                setValues({ name: "", email: "", website: "", size: "", intent: "call", message: "" });
              }}
            >
              {f.success.again}
            </Button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            ref={formRef}
            noValidate
            onSubmit={onSubmit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-5"
          >
            <fieldset>
              <legend className="mb-2 text-[13px] font-normal text-fg">{f.intent}</legend>
              <div className="grid grid-cols-2 gap-1 rounded-[13px] border border-line bg-bg p-1">
                {(["call", "signup"] as const).map((k) => (
                  <label
                    key={k}
                    className={cn(
                      "flex h-10 cursor-pointer items-center justify-center rounded-[10px] text-sm font-normal transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                      values.intent === k ? "bg-btn text-on-btn" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    <input
                      type="radio"
                      name="intent"
                      value={k}
                      checked={values.intent === k}
                      onChange={() => set("intent", k)}
                      className="sr-only"
                    />
                    {f.intents[k]}
                  </label>
                ))}
              </div>
            </fieldset>

            {touched && errorCount > 0 && (
              <p role="alert" className="rounded-[11px] border border-accent-line bg-accent-soft px-3.5 py-2.5 text-[13px] text-fg">
                {fmt(f.errorsSummary, { count: errorCount })}
              </p>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id={id("name")} label={f.name} error={errors.name}>
                <input
                  id={id("name")}
                  className={cn(inputClass(!!errors.name), "h-11")}
                  autoComplete="name"
                  required
                  aria-invalid={!!errors.name}
                  aria-describedby={describedBy("name")}
                  value={values.name}
                  onChange={(e) => set("name", e.target.value)}
                />
              </Field>
              <Field id={id("email")} label={f.email} error={errors.email}>
                <input
                  id={id("email")}
                  type="email"
                  className={cn(inputClass(!!errors.email), "h-11")}
                  autoComplete="email"
                  inputMode="email"
                  required
                  aria-invalid={!!errors.email}
                  aria-describedby={describedBy("email")}
                  value={values.email}
                  onChange={(e) => set("email", e.target.value)}
                />
              </Field>
              <Field id={id("website")} label={f.website} error={errors.website} hint={f.websiteHint}>
                <input
                  id={id("website")}
                  className={cn(inputClass(!!errors.website), "h-11")}
                  autoComplete="url"
                  inputMode="url"
                  placeholder="yourshop.com"
                  required
                  aria-invalid={!!errors.website}
                  aria-describedby={describedBy("website", true)}
                  value={values.website}
                  onChange={(e) => set("website", e.target.value)}
                />
              </Field>
              <Field id={id("size")} label={f.size} error={errors.size}>
                <select
                  id={id("size")}
                  className={cn(inputClass(!!errors.size), "h-11 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9")}
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
                  }}
                  required
                  aria-invalid={!!errors.size}
                  aria-describedby={describedBy("size")}
                  value={values.size}
                  onChange={(e) => set("size", e.target.value)}
                >
                  <option value="" disabled>
                    {f.sizeChoose}
                  </option>
                  {f.sizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field id={id("message")} label={f.message} optional>
              <textarea
                id={id("message")}
                rows={3}
                className={cn(inputClass(false), "resize-y py-2.5")}
                value={values.message}
                onChange={(e) => set("message", e.target.value)}
              />
            </Field>

            <Button type="submit" size="lg" className="mt-1 w-full sm:w-auto sm:self-start">
              {values.intent === "call" ? f.submitCall : f.submitSignup}
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
