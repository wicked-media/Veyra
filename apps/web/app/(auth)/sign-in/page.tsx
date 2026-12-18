import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { resolveAuthMode, resolveOidcConfiguration, safeReturnTo } from "@veyra/auth";
import { BrandMark } from "@/components/brand";
import { SignInForm } from "@/components/forms/sign-in-form";
import { LinkButton } from "@/components/link-button";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

const proofPoints = [
  "One firm-scoped record for every client, matter and team.",
  "Server-enforced access with ethical walls and restricted matters.",
  "An append-only audit trail that cannot be rewritten."
];

export default async function SignInPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; returnTo?: string }>;
}) {
  const session = await getSession();
  if (session) redirect(session.mustChangePassword ? "/account/password" : "/dashboard");

  const query = await searchParams;
  const authMode = resolveAuthMode();
  const oidc = resolveOidcConfiguration();
  const returnTo = safeReturnTo(query.returnTo);
  const showLocal = authMode === "local";
  const showDemo = showLocal && !process.env.DATABASE_URL;
  const oidcStartHref = `/api/auth/oidc/start?returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.08fr_0.92fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar px-14 py-12 text-sidebar-ink lg:flex">
        <div
          className="pointer-events-none absolute -left-28 -top-40 size-[620px] rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.24),transparent_68%)] animate-drift"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-44 -right-24 size-[600px] rounded-full bg-[radial-gradient(circle_at_center,rgba(214,165,96,0.18),transparent_68%)] animate-drift-alt"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 grid-texture opacity-[0.14]"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute -right-6 top-1/2 -translate-y-1/2 select-none font-display text-[34rem] leading-none text-white/[0.035]"
          aria-hidden="true"
        >
          V
        </span>

        <div className="relative flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <BrandMark className="size-7 text-teal-400" />
          </span>
          <div className="leading-none">
            <p className="font-display text-[21px] tracking-[0.2em] text-sidebar-ink">VEYRA</p>
            <p className="mt-1.5 text-[8.5px] uppercase tracking-[0.28em] text-sidebar-muted">
              Legal operating system
            </p>
          </div>
        </div>

        <div className="relative max-w-[520px]">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-400/25 bg-teal-400/[0.08] px-3.5 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.24em] text-teal-400">
            <span className="size-1.5 rounded-full bg-teal-400 animate-pulse-soft" aria-hidden="true" />
            One platform · every practice
          </p>
          <h1
            className="rise-in mt-7 font-display text-[58px] leading-[0.98] font-normal tracking-[-0.02em] text-sidebar-ink xl:text-[68px]"
            style={{ animationDelay: "80ms" }}
          >
            The operating system for the{" "}
            <em className="font-display italic text-teal-400">modern Australian</em> law firm.
          </h1>
          <p
            className="rise-in mt-7 max-w-md text-[14px] leading-relaxed text-sidebar-muted"
            style={{ animationDelay: "180ms" }}
          >
            Matters, clients, documents, deadlines, billing and matter-aware AI — built on one
            secure record, with the controls a legal practice actually needs.
          </p>
          <ul className="mt-9 space-y-4">
            {proofPoints.map((point, index) => (
              <li
                key={point}
                className="rise-in flex items-start gap-3.5 text-[13px] leading-relaxed text-sidebar-muted"
                style={{ animationDelay: `${260 + index * 90}ms` }}
              >
                <span
                  className="mt-1 grid size-5 shrink-0 place-items-center rounded-full border border-teal-400/25 bg-teal-400/10 text-teal-400"
                  aria-hidden="true"
                >
                  <span className="size-1.5 rounded-full bg-teal-400" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[9.5px] uppercase tracking-[0.2em] text-sidebar-muted">
          <span>Designed in Australia</span>
          <span>NSW foundations · 2026</span>
        </div>
      </section>

      <section className="relative flex items-center justify-center overflow-hidden px-5 py-12 sm:px-8">
        <div
          className="pointer-events-none absolute -right-32 top-10 size-[460px] rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.1),transparent_68%)]"
          aria-hidden="true"
        />
        <div className="page-enter relative w-full max-w-[420px]">
          <div className="mb-9 flex items-center gap-3 lg:hidden">
            <BrandMark className="size-9 text-teal-600" />
            <div>
              <p className="font-display text-[19px] tracking-[0.2em] text-ink">VEYRA</p>
              <p className="text-[8.5px] uppercase tracking-[0.24em] text-faint">
                Legal operating system
              </p>
            </div>
          </div>

          <div className="rounded-[2rem] bg-ink/[0.035] p-2 ring-1 ring-ink/[0.05] dark:bg-white/[0.045] dark:ring-white/[0.07]">
            <div className="rounded-[calc(2rem-0.5rem)] border border-line/80 bg-surface/90 px-6 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_24px_60px_-36px_rgba(20,40,48,0.45)] sm:px-8 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <div className="space-y-2.5">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.24em] text-faint">
                  Secure access
                </p>
                <h2 className="font-display text-[34px] leading-[1.05] font-normal tracking-[-0.02em] text-ink">
                  Sign in to your firm
                </h2>
                <p className="text-[13px] leading-relaxed text-muted">
                  {authMode === "oidc"
                    ? "Continue with your firm identity provider. Multi-factor authentication is enforced before a session is created."
                    : "Use the email address your firm administrator set up for you."}
                </p>
              </div>

              {query.error ? (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-xs leading-relaxed text-danger"
                >
                  {query.error}
                </div>
              ) : null}

              <div className="mt-7 space-y-4">
                {oidc.configured ? (
                  <div className="space-y-2.5">
                    <LinkButton
                      href={oidcStartHref}
                      variant="primary"
                      className="w-full"
                      trailingIcon={<ArrowUpRight className="size-3.5" />}
                    >
                      <ShieldCheck className="size-4" aria-hidden />
                      Continue with {oidc.providerLabel}
                    </LinkButton>
                    <p className="text-center text-[11px] leading-relaxed text-faint">
                      You will be redirected to your organisation&apos;s identity provider.
                      {oidc.mfaRequired ? " MFA is required." : " MFA is not enforced by this deployment."}
                    </p>
                  </div>
                ) : null}

                {authMode === "oidc" && !oidc.configured ? (
                  <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-xs leading-relaxed text-danger">
                    <p className="font-semibold">Identity sign-in is not configured.</p>
                    <p className="mt-1">
                      Production requires a managed OIDC issuer and client. Missing:{" "}
                      {oidc.missing.join(", ")}. Local password sign-in is disabled in production.
                    </p>
                  </div>
                ) : null}

                {showLocal && oidc.configured ? (
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-line" />
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-faint">
                      Development only
                    </span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                ) : null}

                {showLocal ? <SignInForm /> : null}
              </div>
            </div>
          </div>

          {showDemo ? (
            <div className="mt-6 rounded-[1.75rem] bg-ink/[0.03] p-1.5 ring-1 ring-ink/[0.04] dark:bg-white/[0.04] dark:ring-white/[0.06]">
              <div className="rounded-[calc(1.75rem-0.375rem)] border border-line/70 bg-surface/70 p-4">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-teal-600">
                  Local development
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  The seeded demonstration firm is{" "}
                  <span className="font-medium text-ink">Marlow &amp; Finch Legal</span>.
                </p>
                <dl className="mt-2.5 space-y-1 font-mono text-[11.5px] text-ink">
                  <div className="flex justify-between gap-3">
                    <dt className="text-faint">Email</dt>
                    <dd>eleanor@marlowfinch.demo</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-faint">Password</dt>
                    <dd>Veyra!Demo2026</dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-[10.5px] leading-relaxed text-faint">
                  Demonstration data only. Never enable local seeding against production records.
                </p>
              </div>
            </div>
          ) : null}

          <p className="mt-7 text-[11px] leading-relaxed text-faint">
            Veyra is practice management software, not a source of legal advice. Access is logged and
            subject to your firm&apos;s professional obligations.
          </p>
        </div>
      </section>
    </main>
  );
}
