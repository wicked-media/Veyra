# End-to-end tests

The Playwright suite covers the sign-in layout and the key signed-in pages in light and dark
themes at desktop (1440×900) and mobile (390×844) widths. Each layout check confirms the heading,
the active theme, no horizontal overflow and no console or page errors. The workflow checks also
cover:

- Matter workspace chapter switching across all eight chapters of the seeded lease matter.
- Matter access management: add and remove a team member, apply and remove an ethical wall with a
  reason, confirm the walled administrator sees the not-found page and API response, and check the
  audit events in the Activity chapter. Priya sees no access controls.
- The New version dialog and file upload on a seeded document.
- Firm-clock dates and greeting in `Australia/Sydney` while the browser runs in another timezone.
- Priya's read-only Members view: team list visible, management controls absent.

## Run

```bash
pnpm exec playwright install chromium   # once per machine
pnpm test:e2e
```

The suite starts its own Next.js dev server on port 3100 with an isolated data directory in
`.data/e2e` (deleted and re-seeded on every run) and a separate output directory, so it can run
beside `pnpm dev`. The data directory holds the PGlite database in `.data/e2e/database` and
uploaded files in `.data/e2e/documents`. It signs in as the synthetic demo owner, Priya and Sophie,
then reuses those sessions across the four viewport/theme projects.
It never touches `.data/pglite`, `.data/documents` or a `DATABASE_URL` database. The upload check
adds a new version of a seeded document, so each run uses the fresh database.

Environment overrides:

- `VEYRA_E2E_PORT` changes the server port (default `3100`).
- `PLAYWRIGHT_LAUNCH_ARGS` adds Chromium flags, for example `--no-sandbox` in containers without
  a Chromium sandbox.

## CI

`.github/workflows/ci.yml` runs the suite in the `Playwright browser tests` job on
`ubuntu-latest`. The job installs Chromium with `pnpm exec playwright install --with-deps chromium`
and runs `pnpm test:e2e`. On failure, it uploads `test-results` (traces and screenshots).

## Coverage

- Sign-in: form, demo credentials, brand panel on desktop and hidden on mobile, theme, overflow.
- Signed-in pages: dashboard, matters, clients, tasks, documents, calendar, AI assistant,
  insights, administration, members, roles, audit log and a matter detail page.
- Theme toggle: switches the theme and stores the choice.
- Matter chapters: Overview, Parties, Tasks, Documents, Calendar, Activity, Billing and AI
  assistant, with URL, active tab and content checks.
- Matter access: owner adds and removes a team member, applies and removes an ethical wall with a
  reason, a separate administrator session sees the not-found page and API 404 while walled, and the
  Activity chapter shows the audit events. Priya's read-only check hides the controls.
- New version upload: opens the modal dialog, checks it fits the viewport, uploads a text file and
  confirms the version number and count increase.
- Firm clock: dashboard greeting and long date, and the matter Opened date, match the organisation
  timezone while the browser uses a different timezone.
- Priya read-only Members: shows the team table and hides invite, role and save controls; the
owner view still shows those controls.

The wider Stage 3 list is still planned:

1. Forced password change and sign-out.
2. Permission-aware navigation and direct-URL denial.
3. Matter creation, team visibility and restricted-matter 404s.
4. Ethical-wall denial through search, tasks and audit views across the browser flows.
5. Keyboard navigation and command palette.
6. Accessibility checks on primary flows.

Tests must run against an isolated database and synthetic `.demo` data, never real client data.
