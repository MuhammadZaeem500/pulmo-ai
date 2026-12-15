# PulmoAI Frontend Architecture

PulmoAI is a patient, doctor, and admin portal for pulmonary care. This repository is the Next.js frontend. The NestJS API lives in the sibling repository `pulmo-ai-backend`. This repo has no database code and no Prisma schema.

## 1. Stack

| Concern | Choice (version from `package.json`) |
| --- | --- |
| Framework | Next.js 16.2.12, App Router |
| UI | React 19.2.4, TypeScript 5.9.3 (`strict`) |
| Styling | Tailwind CSS 4.3.5 via `@tailwindcss/postcss`; `lucide-react` icons |
| HTTP | `axios` 1.21.1 (single shared instance in `src/services/api.ts`) |
| Auth | Firebase 13.4.0 (`src/lib/firebase.ts`) plus a backend-issued JWT |
| Client state | React context providers and `localStorage`. There is no Redux store in this repo. |
| Dev / build | `npm run dev` runs `next dev --webpack`; `npm run build` uses Next's default bundler |

Dependency versions are exact pins (no `^` or `~`), and `package-lock.json` is tracked.

## 2. Root Layout and Providers

`src/app/layout.tsx` wraps every page in this order:

```
ThemeProvider → LocaleProvider → ToastProvider → AuthProvider → page
```

Google Fonts load through a stylesheet `<link>` in `<head>`.

## 3. Directory Map

```
pulmo-ai/
├── middleware.ts            Route gate for /admin, /doctor, /patient (repo root, not src/)
├── next.config.ts           Redirects only (/help, /privacy-policy, /terms-of-service, /cookie-policy)
├── eslint.config.mjs        eslint-config-next core-web-vitals + typescript
├── public/locales/          common.json and know-your-medicine.json per locale (not imported by src; see §9)
└── src/
    ├── app/                 App Router routes
    │   ├── page.tsx         Public landing page
    │   ├── help-center, privacy, terms, cookies, not-found.tsx
    │   ├── auth/            admin, doctor, patient: sign-in, sign-up, reset-password;
    │   │                    doctor also has pending-verification and sign-up/consultation-hours;
    │   │                    shared auth/verify
    │   ├── admin/           Admin portal (layout.tsx guards the role on mount)
    │   ├── doctor/          Doctor portal (layout.tsx guards the role on mount)
    │   └── patient/         Patient portal, incl. chatbot, symptom-tracker, medical-history
    ├── components/
    │   ├── auth/            ResetPasswordScreen.tsx (shared reset-password screen)
    │   ├── admin/           Admin sidebar, modals, AuthHeroBanner
    │   ├── doctor/          DoctorSidebar, AuthStepper, AuthHeroBanner
    │   ├── patient/         PatientSidebar, AuthHeroBanner
    │   ├── chat/            ChatWorkspace (shared chat view)
    │   ├── chatbot/         Voice input, voice-to-text, two-way voice, voice overlay (not mounted by any page; see §9)
    │   ├── common/          Shared cards, modals (Modal.tsx, AdminModal.tsx, RecordModalShell.tsx),
    │   │                    notifications, SearchInput.tsx, ConsultationHoursModal.tsx
    │   ├── landing/         Landing-page sections
    │   ├── legal/           LegalPageLayout
    │   ├── providers/       AuthProvider, LocaleProvider, ThemeProvider, ToastProvider, SettingsProvider
    │   └── ui/              Toast, ToastContainer, ConfirmationModal, LanguageDropdown, ThemeToggle
    ├── hooks/               useToast, useStatusToasts, useClickOutside, usePatientSelectOptions,
    │                        and the voice hooks (not mounted by any page; see §9)
    ├── lib/                 Framework-free helpers (see §6)
    ├── services/            One module per API area, all using `api` from api.ts
    ├── types/               Shared TypeScript types per domain
    └── i18n/                en.ts, es.ts, fr.ts, de.ts, index.ts
```

## 4. Routing and Route Protection

Protection runs in two places:

1. **`middleware.ts` (edge, cookies):** Applies to `/admin/*`, `/doctor/*`, and `/patient/*`.
   - No `accessToken` or `token` cookie: redirect to that portal's sign-in page (`?from=` keeps the return path).
   - Wrong `userRole` cookie: redirect to that portal's sign-in. Admin requires `ADMIN`, doctor requires `DOCTOR`, patient accepts `PATIENT` or `USER`.
2. **Role layouts (`src/app/{admin,doctor,patient}/layout.tsx`):** On mount, read `localStorage` (`accessToken` or `token`) and redirect to sign-in if it is missing. Then load the profile.

The cookies are set by client code, not by the server. `AuthProvider.tsx` and `auth.service.ts` write `accessToken`, `token`, and `userRole` as non-HttpOnly cookies with a 7-day `max-age`. So the middleware is a navigation gate, not a security boundary. The backend must enforce authorization on every endpoint.

Sign-out (`auth.service.ts`) clears the `token`, `accessToken`, `user`, `firebaseUid`, and `userId` storage keys, then expires the three cookies. On a 401 from a non-auth request, `api.ts` first tries one Firebase token refresh. If that fails, it clears the same session. Sign-in, sign-up, and social-sync requests are excluded from this clearing.

## 5. Authentication Flow

- `AuthProvider` subscribes to `onIdTokenChanged` (Firebase). It stores a Firebase token only when no backend token exists. A stored backend JWT is never replaced by the 1-hour Firebase token, because that replacement logged users out mid-session.
- `api.ts` attaches `Authorization: Bearer …` to every request. It prefers the stored backend JWT and falls back to `currentUser.getIdToken()`.
- `api.ts` sets the base URL from `NEXT_PUBLIC_API_URL` (default `http://localhost:3000`).
- Sign-in methods: email/password, Google, and GitHub. The social flow posts to the backend's `/auth/social-sync` endpoint. Shared logic lives in `auth.service.ts` (`createFirebaseAccount`, `firebaseSocialSignIn`, and `setAuthSession`).
- Admin sign-up page renders only when `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP` is `"true"`. The backend also requires its own flag, so the page check is cosmetic.

## 6. Shared Helpers (`src/lib/`)

| File | Purpose |
| --- | --- |
| `a11y.ts` | `activateOnKey`: makes a `role="button"` element respond to Enter and Space |
| `error.ts` | `getErrorMessage`, `getLocalizedErrorMessage` |
| `firebase.ts` | `getFirebaseApp`, `getFirebaseAuth`; return `null` during SSR or when the app is not initialised |
| `markdown.ts` | `parseMarkdown`, `renderMarkdown` for chatbot replies |
| `notification-format.ts` | `categoryBadgeLabel`, `formatRelativeTime`. Used by `NotificationCenter.tsx` and `NotificationsView.tsx` |
| `speech-recognition.ts` | Web Speech API types and `getSpeechRecognitionConstructor()` |
| `voice-recording.ts` | `startTranscriptionRecorder()`: MediaRecorder capture, then `transcribeVoice`, with `onProcessing`, `onTranscript`, and `onFailure` callbacks |

## 7. Services and API

Each module in `src/services/` wraps `api` for one area: `admin`, `appointment`, `auth`, `consultation`, `doctor-chat`, `doctor`, `medical-records`, `notification`, `prescription`, `profile`, `settings`, `symptom`, `test`, `voice`. Examples:

- `POST /auth/patient/sign-up`, `POST /auth/doctor/sign-up`, `POST /auth/admin/sign-up`
- `GET /doctor/patients`, `POST /doctor/prescriptions`, `POST /doctor/consultation-notes`
- `POST /patient/symptoms`, `GET /patient/prescriptions`
- `POST /patient/chatbot/voice/transcribe` (multipart audio), `POST /patient/chatbot/voice/speak` (returns an audio blob)
- `GET /admin/notifications`, `GET /admin/security/dashboard`

## 8. Internationalization

- `src/i18n/en.ts` defines `TranslationKey = keyof typeof en`. `es.ts`, `fr.ts`, and `de.ts` are typed as `Record<TranslationKey, string>`, so a missing key fails `npm run typecheck`.
- `src/i18n/index.ts` exports `TRANSLATIONS`, `LANG_CODE_MAP`, `LOCALE_TAG_MAP`, and `RTL_LANG_CODES`. RTL is not active: no current locale is RTL.
- Components call `useLocale()` from `LocaleProvider`, which exposes `t(key, fallback)`, `setLanguage`, `setTimeZone`, `dateFormat`, and `setDateFormat`.

## 9. Known Gaps

- `public/locales/*` and `next-i18next.config.js` are not used at runtime. All strings come from `src/i18n/`.
- The voice hooks (`hooks/useVoiceToText.ts`, `useVoiceDictation.ts`, `useTwoWayVoiceChat.ts`, `useUnifiedVoiceModes.ts`, `useVoiceMode.ts`, `useChatbotVoiceMode.ts`) and the `components/chatbot/*` voice components are not imported by any page or layout. The voice pipeline described in §6 and §10 is therefore unused at runtime until those are mounted or removed.
- These `package.json` dependencies are not imported anywhere in `src/`: `@emotion/react`, `@emotion/styled`, `@mui/material`, `@mui/icons-material`, `date-fns`, `date-fns-tz`, `next-i18next`, `next-themes`, `react-i18next`, `react-router-dom`, `playwright`, `@playwright/test`. Removing them is a separate change.
- There is no test suite in this repo. CI runs typecheck, lint, and build only.
- Duplication is reduced by shared modules (see §10), but some pairs remain: the three `AuthHeroBanner.tsx` files, and the two sidebars.

## 10. Shared Abstractions Added in Recent Refactors

- **Reset password:** `components/auth/ResetPasswordScreen.tsx` exports `resetPasswordThemes` (admin, doctor, patient). The three `auth/*/reset-password/page.tsx` files are thin wrappers.
- **Voice (unmounted, see §9):** `hooks/useVoiceToText.ts` and `hooks/useVoiceDictation.ts` both call `startTranscriptionRecorder`. Shared speech types live in `lib/speech-recognition.ts`.
- **Click-outside:** `hooks/useClickOutside.ts` replaces the hand-written mousedown listeners in the notification bells, the patient layout, `LanguageDropdown`, and the admin clinics page.
- **Record modals:** `components/common/RecordModalShell.tsx` provides the overlay, header, and footer for the prescription and test modals. `hooks/usePatientSelectOptions.ts` loads their patient picklist.
- **Doctor list pages:** `components/common/SearchInput.tsx` is the search field for the patients, notes, tests, and prescriptions pages.
- **Consultation hours:** the doctor profile page uses the shared `components/common/ConsultationHoursModal.tsx`. It no longer has its own copy.
- **Notifications:** `services/notification.service.ts` normalizes API items. Formatting is in `lib/notification-format.ts`.
- **Auth service:** `services/auth.service.ts` uses `createFirebaseAccount` for both patient and admin sign-up, and `firebaseSocialSignIn` for Google and GitHub.

## 11. Environment Variables

Names only. Values live in `.env.local`, which is git-ignored.

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP`
