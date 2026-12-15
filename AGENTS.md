# AGENTS.md — Rules for AI Coding Agents in `pulmo-ai`

This is the Next.js frontend. See `ARCHITECTURE.md` for the layout and `CLAUDE.md` for the short-form guardrails.

## 1. Commands

Run these from the repo root. CI (`.github/workflows/ci-cd.yml`, Node 20) runs the first three steps and the build on every push and PR to `main`.

```bash
npm ci --ignore-scripts   # install from the lockfile (CI uses this exact command)
npm run typecheck         # tsc --noEmit
npm run lint              # eslint (flat config in eslint.config.mjs)
npm run build             # next build
npm run dev               # next dev --webpack
```

All three checks must exit 0 before a change is done. There is no test suite in this repo.

## 2. Dependency Policy

- Pin exact versions in `package.json`. Every current entry is an exact pin. Do not add `^` or `~` ranges.
- `package-lock.json` must stay tracked and committed with any dependency change. CI uses `npm ci`, which fails if the lockfile is out of sync.
- Install with `--ignore-scripts`, matching CI.
- Do not run tools through unpinned `npx`. Install a pinned version into a scratch location instead.
- Do not add a dependency for something `src/lib/` or `src/hooks/` already covers.

## 3. Code Standards

These follow the ESLint config and the SonarCloud findings already fixed in this repo.

- **TypeScript:** Keep `strict` clean. Avoid `any`. Define explicit types for API requests and responses in `src/types/` or next to the service that uses them.
- **Callbacks:** Pass an explicit arrow to `.map(...)`, not a direct function reference. Example: `items.map((item, index) => normalize(item, index))`.
- **Numbers:** Use `Number.isNaN` and `Number.parseInt`, not the global `isNaN` or `parseInt`.
- **Accessibility:**
  - Every `<label>` gets `htmlFor`, and its control gets a matching `id`.
  - Use a native `<button>` for clickable elements. If a `role="button"` element is unavoidable, call `activateOnKey` from `src/lib/a11y.ts` so Enter and Space work.
  - Keep `id` values unique when rendering lists. Use the item key in the id, not a shared constant.
- **Async UI handlers:** Wrap the body in `try/catch`. On failure, call `toast.fromError(error, fallbackKey, fallback)` from `useToast()`. Do not swallow errors silently. Use `void` for fire-and-forget promises.
- **Regexes:** Avoid patterns with nested or overlapping quantifiers (ReDoS risk). Test any new regex against long non-matching input.
- **Secrets:** Never hard-code a credential. Read values from `process.env.NEXT_PUBLIC_*` and keep them in `.env.local`. Do not print or commit values. Only the names belong in docs.
- **Tailwind:** Write arbitrary-value classes as full literal strings (for example `accent-[#9B59B6]`). Tailwind only generates classes it can find in the source text, so a class built from parts will not be emitted.

## 4. Internationalization

- Every user-facing string goes through `t(key, fallback)` from `useLocale()`.
- A new key must be added to all four files: `src/i18n/en.ts`, `es.ts`, `fr.ts`, and `de.ts`. `es.ts`, `fr.ts`, and `de.ts` are typed `Record<TranslationKey, string>`, so a missing key fails typecheck.
- Keep existing strings and key names unchanged unless you are updating every locale together. Renaming a key breaks lookups.
- Do not add a `sonar.cpd.exclusions` rule for `src/i18n/**`. The dictionaries contribute 0% duplication, and excluding them would hide nothing useful.

## 5. Preserve Existing Behaviour

- Keep the custom toast system (`ToastProvider`, `useToast`). Do not add another toast library.
- Keep the admin sign-up gate: the page renders only when `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP` is `"true"`.
- Keep the route redirects in `next.config.ts`.
- Refactors must keep runtime behaviour and UI identical. Put shared logic in a helper and leave the visible output alone.

## 6. DRY Guidelines

Before writing route-level code, check these modules and reuse them:

| Need | Reuse |
| --- | --- |
| Reset-password screen (any role) | `src/components/auth/ResetPasswordScreen.tsx` with a `resetPasswordThemes` entry |
| Errors and messages | `src/lib/error.ts`, `toast.fromError` |
| Keyboard activation | `src/lib/a11y.ts` (`activateOnKey`) |
| Click outside a dropdown or panel | `src/hooks/useClickOutside.ts` |
| Doctor new-record modal (prescription, test) | `src/components/common/RecordModalShell.tsx`, `src/hooks/usePatientSelectOptions.ts` |
| Search field on list pages | `src/components/common/SearchInput.tsx` |
| Consultation hours editor | `src/components/common/ConsultationHoursModal.tsx` |
| Notification formatting | `src/lib/notification-format.ts` |
| Voice capture and transcription | `src/lib/voice-recording.ts` (`startTranscriptionRecorder`), `src/lib/speech-recognition.ts` |
| Markdown in chatbot replies | `src/lib/markdown.ts` |
| Sign-up and social sign-in | `createFirebaseAccount` and `firebaseSocialSignIn` in `src/services/auth.service.ts` |
| HTTP calls | The shared `api` instance in `src/services/api.ts`, through a service module |

If you add a fourth copy of something in this table, extract it first.

## 7. Medical Content and Compliance

- All AI output is advisory and pending physician review. Do not write UI or copy that presents a diagnosis as settled.
- Do not bypass role checks, privacy notices, or consent flows to make a feature work.
- Prescriptions can be created or updated only by a verified doctor on a consultation. The frontend guard is a convenience. The backend must enforce the rule.
- When showing mathematical or probabilistic notation in docs or chat replies, use LaTeX (`$...$` inline, `$$...$$` display).
