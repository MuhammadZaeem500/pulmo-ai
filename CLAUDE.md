# CLAUDE.md — PulmoAI Frontend

PulmoAI is an undergraduate Final Year Project (UMT Lahore) for pulmonary healthcare triage, diagnostics support, and record management in Pakistan. This repo is the Next.js 16 frontend (App Router, React 19, TypeScript, Tailwind CSS 4). The NestJS API and PostgreSQL/Prisma database are in the sibling repo `pulmo-ai-backend`.

Deeper references: `ARCHITECTURE.md` (layout, auth, i18n, voice) and `AGENTS.md` (full rules). Read those before large changes.

## Commands

```bash
npm ci --ignore-scripts   # install from the lockfile
npm run typecheck         # must exit 0
npm run lint              # must exit 0
npm run build             # must exit 0
npm run dev               # next dev --webpack
```

Run all three checks before calling a change done. The repo has no test suite.

## Key Entry Points

- `src/app/layout.tsx`: provider tree (`ThemeProvider` → `LocaleProvider` → `ToastProvider` → `AuthProvider`)
- `middleware.ts` (repo root): cookie-based gate for `/admin`, `/doctor`, `/patient`
- `src/services/api.ts`: the shared axios instance and token handling
- `src/i18n/en.ts` (keys) and `es.ts`, `fr.ts`, `de.ts` (translations)
- `src/lib/`, `src/hooks/`, `src/components/auth/`: shared helpers to reuse before writing new code

## Guardrails

- **Accessibility:** Every `<label>` has `htmlFor` and its control has a matching `id`. Use native `<button>`. If `role="button"` is unavoidable, use `activateOnKey` from `src/lib/a11y.ts`.
- **Async errors:** Wrap async UI handlers in `try/catch` and report with `toast.fromError(...)`. Use the custom toast system only.
- **Code quality (SonarCloud):** Pass explicit arrows to `.map(...)`. Use `Number.isNaN` and `Number.parseInt`. Avoid ReDoS-prone regexes. Do not hard-code secrets.
- **Dependencies:** Keep exact version pins in `package.json`. Commit `package-lock.json` with any dependency change, because CI runs `npm ci`.
- **i18n:** New keys go in all four locale files. Keep the existing strings unchanged.
- **Preserve behaviour:** Keep the admin sign-up gate (`NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP`) and the existing UI and runtime behaviour of any refactor.
- **Styling:** Tailwind utility classes only. Arbitrary values must be full literal strings so Tailwind can generate them. Keep layouts responsive across mobile, tablet, and desktop.

## Domain Rules

- **RBAC:** Every `/admin`, `/doctor`, and `/patient` route must check the user's role. The middleware is a navigation gate only, because its cookies are client-set. The backend is the real authority.
- **Prescriptions:** Only a verified doctor attached to a consultation can create or update a prescription. The backend enforces this, and the frontend must not offer the action to other roles.
- **High urgency:** When the symptom analyzer returns a high-urgency result, the UI must prominently prompt the patient to book an appointment. The symptom tracker uses `urgency` values `LOW`, `MEDIUM`, `HIGH`, and `EMERGENCY`, and treats `HIGH` and `EMERGENCY` as needing attention. A dedicated appointment prompt for these values is not confirmed in code yet. Verify before claiming it exists.
- **AI output:** All AI output is advisory and pending physician review. Do not present it as a confirmed diagnosis.
