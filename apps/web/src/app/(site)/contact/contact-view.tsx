"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Loader2,
  Mail,
  MessageSquare,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

const SUPPORT_EMAIL = "support@handigo.me";
const SAFETY_EMAIL = "safety@handigo.me";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://handigo.me/api/v1";

const TOPICS = [
  "General support",
  "Safety concern",
  "Account",
  "Job or dispute",
] as const;

type Topic = (typeof TOPICS)[number];

const MESSAGE_MIN = 20;
const MESSAGE_MAX = 2000;

type Word = { text: string; color: string };

// Same word-by-word reveal used by the landing page headings
function Heading({
  id,
  as: Tag = "h2",
  words,
  size = "text-[10vw]",
}: {
  id: string;
  as?: "h1" | "h2";
  words: Word[];
  size?: string;
}) {
  const MotionTag = motion[Tag];

  return (
    <MotionTag
      id={id}
      className={`mt-3 flex w-full justify-start gap-[.25em] whitespace-nowrap text-left font-display font-extrabold leading-[.9] tracking-[-.04em] ${size}`}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.4 }}
    >
      {words.map((word, index) => (
        <span
          key={word.text}
          className="inline-block overflow-hidden pb-[.08em] pt-[.14em]"
        >
          <motion.span
            className={`inline-block ${word.color}`}
            variants={{
              hidden: { y: "110%", opacity: 0 },
              visible: {
                y: "0%",
                opacity: 1,
                transition: { duration: 0.9, ease: EASE, delay: index * 0.15 },
              },
            }}
          >
            {word.text}
          </motion.span>
        </span>
      ))}
    </MotionTag>
  );
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Lift({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="h-full"
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
    >
      {children}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

type Values = {
  name: string;
  email: string;
  topic: Topic;
  reference: string;
  message: string;
  website: string; // honeypot, real people never fill it
};

type Errors = Partial<Record<"name" | "email" | "message", string>>;

const EMPTY: Values = {
  name: "",
  email: "",
  topic: "General support",
  reference: "",
  message: "",
  website: "",
};

const FIELD =
  "w-full border bg-white text-base text-brand-ink placeholder:text-brand-ink/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

function validate(values: Values): Errors {
  const errors: Errors = {};
  if (values.name.trim().length < 2) errors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))
    errors.email = "Enter a valid email address.";
  const length = values.message.trim().length;
  if (length < MESSAGE_MIN)
    errors.message = `Write at least ${MESSAGE_MIN} characters so we can help.`;
  else if (length > MESSAGE_MAX)
    errors.message = `Keep it under ${MESSAGE_MAX} characters.`;
  return errors;
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-4 px-2">
        <label htmlFor={id} className="text-sm font-bold text-brand-ink">
          {label}
        </label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-2 px-2 text-sm font-medium text-[#B3261E]"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function ContactForm() {
  const uid = useId();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    // Bots fill the hidden field. Pretend it worked and send nothing.
    if (values.website) {
      setStatus("sent");
      return;
    }

    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = (["name", "email", "message"] as const).find(
        (key) => found[key],
      );
      if (first) document.getElementById(`${uid}-${first}`)?.focus();
      return;
    }

    setStatus("sending");
    try {
      const response = await fetch(`${API_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          topic: values.topic,
          reference: values.reference.trim() || undefined,
          message: values.message.trim(),
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  function reset() {
    setValues(EMPTY);
    setErrors({});
    setStatus("idle");
  }

  const count = values.message.length;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {status === "sent" ? (
        <motion.div
          key="sent"
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="flex min-h-96 flex-col justify-between gap-10 rounded-3xl bg-brand-lime p-6 text-brand-ink sm:p-8"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-brand-ink text-brand-lime">
            <Check className="size-7" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-heading text-3xl font-semibold sm:text-4xl">
              Message sent
            </h3>
            <p className="mt-3 max-w-md text-pretty leading-7 text-brand-ink/80 sm:text-lg sm:leading-8">
              Thanks, {values.name.trim().split(" ")[0] || "there"}. We aim to
              reply within two business days at {values.email.trim()}.
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-6 inline-flex h-12 items-center rounded-full bg-brand-ink px-6 text-sm font-semibold text-brand-lime transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ink focus-visible:ring-offset-2"
            >
              Send another message
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          noValidate
          onSubmit={onSubmit}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6 rounded-3xl border border-border bg-background p-6 sm:p-8"
        >
          <fieldset>
            <legend className="mb-3 px-2 text-sm font-bold text-brand-ink">
              What is this about?
            </legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((topic) => (
                <label key={topic} className="cursor-pointer">
                  <input
                    type="radio"
                    name={`${uid}-topic`}
                    value={topic}
                    checked={values.topic === topic}
                    onChange={() => set("topic", topic)}
                    className="peer sr-only"
                  />
                  <span className="inline-flex h-11 items-center rounded-full border border-border bg-white px-5 text-sm font-semibold text-brand-ink transition-colors hover:border-brand-ink/40 peer-checked:border-brand-ink peer-checked:bg-brand-ink peer-checked:text-brand-lime peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2">
                    {topic}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field
              id={`${uid}-name`}
              label="Your name"
              error={errors.name}
            >
              <input
                id={`${uid}-name`}
                type="text"
                autoComplete="name"
                value={values.name}
                onChange={(e) => set("name", e.target.value)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? `${uid}-name-error` : undefined}
                placeholder="Ahmed Khan"
                className={`${FIELD} h-14 rounded-full px-6 ${
                  errors.name ? "border-[#E5484D]" : "border-border"
                }`}
              />
            </Field>

            <Field
              id={`${uid}-email`}
              label="Account email"
              error={errors.email}
            >
              <input
                id={`${uid}-email`}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={values.email}
                onChange={(e) => set("email", e.target.value)}
                aria-invalid={!!errors.email}
                aria-describedby={
                  errors.email ? `${uid}-email-error` : undefined
                }
                placeholder="you@example.com"
                className={`${FIELD} h-14 rounded-full px-6 ${
                  errors.email ? "border-[#E5484D]" : "border-border"
                }`}
              />
            </Field>
          </div>

          <Field
            id={`${uid}-reference`}
            label="Job or dispute ID"
            hint="Optional"
          >
            <input
              id={`${uid}-reference`}
              type="text"
              autoComplete="off"
              value={values.reference}
              onChange={(e) => set("reference", e.target.value)}
              placeholder="Paste it from your dashboard"
              className={`${FIELD} h-14 rounded-full border-border px-6`}
            />
          </Field>

          <Field
            id={`${uid}-message`}
            label="Message"
            hint={`${count}/${MESSAGE_MAX}`}
            error={errors.message}
          >
            <textarea
              id={`${uid}-message`}
              rows={6}
              maxLength={MESSAGE_MAX}
              value={values.message}
              onChange={(e) => set("message", e.target.value)}
              aria-invalid={!!errors.message}
              aria-describedby={
                errors.message ? `${uid}-message-error` : undefined
              }
              placeholder="Tell us what happened and what you need."
              className={`${FIELD} resize-y rounded-3xl px-6 py-4 leading-7 ${
                errors.message ? "border-[#E5484D]" : "border-border"
              }`}
            />
          </Field>

          {/* Honeypot. Hidden from people and screen readers. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor={`${uid}-website`}>Website</label>
            <input
              id={`${uid}-website`}
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={(e) => set("website", e.target.value)}
            />
          </div>

          {status === "error" && (
            <p
              role="alert"
              className="rounded-2xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-5 py-4 text-sm font-medium leading-6 text-[#B3261E]"
            >
              We could not send your message. Try again, or email us directly at{" "}
              <a className="underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xs text-xs leading-5 text-muted-foreground">
              Never include passwords, one-time codes, or card and bank details.
            </p>
            <button
              type="submit"
              disabled={status === "sending"}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-brand-ink px-8 text-base font-semibold text-brand-lime transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {status === "sending" ? (
                <>
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  Sending
                </>
              ) : (
                <>
                  Send message
                  <ArrowUpRight className="size-5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function ContactView() {
  return (
    <MotionConfig reducedMotion="user">
      <main className="w-full overflow-hidden bg-brand-paper">
        {/* Intro */}
        <section
          aria-labelledby="contact-heading"
          className="px-3 pb-12 pt-28 sm:px-4 sm:pb-16 sm:pt-36"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            Contact
          </p>
          <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:gap-10">
            <Heading
              id="contact-heading"
              as="h1"
              words={[
                { text: "Get", color: "text-brand-ink" },
                { text: "help.", color: "text-primary" },
              ]}
              size="text-[12vw] 2xl:w-auto 2xl:shrink-0"
            />
          </div>
          <p className="mt-8 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
            For the fastest help, include the email on your account and the
            relevant job or dispute ID. Never send passwords or financial
            credentials.
          </p>
        </section>

        {/* Ways to reach us */}
        <section aria-label="Ways to contact Handigo" className="pb-20 sm:pb-28">
          <div className="mx-auto grid gap-4 px-4 sm:px-6 md:grid-cols-3 lg:gap-5 lg:px-8">
            <Reveal>
              <Lift>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Handigo%20support%20request`}
                  className="group flex h-full min-h-64 flex-col justify-between rounded-3xl bg-brand-lime p-6 text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <Mail className="size-8" aria-hidden="true" />
                    <span
                      className="flex size-10 items-center justify-center rounded-full bg-brand-ink text-brand-lime transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                      aria-hidden
                    >
                      <ArrowUpRight className="size-5" />
                    </span>
                  </div>
                  <div>
                    <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
                      General support
                    </h2>
                    <p className="mt-2 break-all text-sm font-semibold text-brand-ink/75 sm:text-base">
                      {SUPPORT_EMAIL}
                    </p>
                  </div>
                </a>
              </Lift>
            </Reveal>

            <Reveal delay={0.08}>
              <Lift>
                <a
                  href={`mailto:${SAFETY_EMAIL}?subject=Handigo%20safety%20concern`}
                  className="group flex h-full min-h-64 flex-col justify-between rounded-3xl bg-brand-ink p-6 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <MessageSquare
                      className="size-8 text-brand-lime"
                      aria-hidden="true"
                    />
                    <span
                      className="flex size-10 items-center justify-center rounded-full bg-brand-lime text-brand-ink transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
                      aria-hidden
                    >
                      <ArrowUpRight className="size-5" />
                    </span>
                  </div>
                  <div>
                    <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
                      Safety concerns
                    </h2>
                    <p className="mt-2 break-all text-sm font-semibold text-white/70 sm:text-base">
                      {SAFETY_EMAIL}
                    </p>
                  </div>
                </a>
              </Lift>
            </Reveal>

            <Reveal delay={0.16}>
              <div className="flex h-full min-h-64 flex-col justify-between rounded-3xl border border-border bg-background p-6 sm:p-8">
                <Clock3 className="size-8 text-primary" aria-hidden="true" />
                <div>
                  <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
                    Response time
                  </h2>
                  <p className="mt-2 text-pretty text-sm leading-6 text-muted-foreground sm:text-base">
                    We aim to respond within two business days.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Contact form */}
        <section
          aria-labelledby="form-heading"
          className="px-3 pb-20 sm:px-4 sm:pb-28"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-primary">
            Message
          </p>
          <Heading
            id="form-heading"
            words={[
              { text: "Write", color: "text-brand-ink" },
              { text: "to", color: "text-brand-ink" },
              { text: "us.", color: "text-primary" },
            ]}
          />

          <div className="mt-10 grid gap-10 px-1 sm:px-2 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
            <Reveal>
              <p className="max-w-md text-pretty text-lg leading-8 text-muted-foreground">
                Prefer a form to email? Pick a topic, tell us what happened, and
                it goes straight to the team that handles it.
              </p>
              <ul className="mt-8 space-y-4 border-t border-border pt-8 text-muted-foreground">
                <li className="flex gap-3 leading-7">
                  <Check
                    className="mt-1 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Use the email on your Handigo account so we can find it.
                </li>
                <li className="flex gap-3 leading-7">
                  <Check
                    className="mt-1 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Add the job or dispute ID when your message is about one.
                </li>
                <li className="flex gap-3 leading-7">
                  <Check
                    className="mt-1 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  In immediate danger, contact local emergency services first.
                </li>
              </ul>
            </Reveal>

            <Reveal delay={0.1}>
              <ContactForm />
            </Reveal>
          </div>
        </section>

        {/* Disputes */}
        <section
          aria-labelledby="dispute-heading"
          className="bg-brand-ink px-3 pb-20 pt-14 text-white sm:px-4 sm:pb-28 sm:pt-20"
        >
          <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-lime">
            Disputes
          </p>
          <Heading
            id="dispute-heading"
            words={[
              { text: "Job", color: "text-white" },
              { text: "gone", color: "text-white" },
              { text: "wrong?", color: "text-brand-lime" },
            ]}
          />

          <Reveal className="mt-10 rounded-3xl border border-white/10 bg-white/[.06] p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
              When a job has gone wrong
            </h2>
            <p className="mt-3 max-w-2xl text-pretty leading-7 text-white/70 sm:text-lg sm:leading-8">
              Open the job in your dashboard and use{" "}
              <strong className="font-semibold text-brand-lime">
                Open a dispute
              </strong>
              . That keeps the concern tied to the job record and gives the
              admin team the context needed to review it.
            </p>
          </Reveal>
        </section>
      </main>
    </MotionConfig>
  );
}