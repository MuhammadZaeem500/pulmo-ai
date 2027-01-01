# PulmoAI

Web client for **PulmoAI**, an AI-assisted pulmonary health advisory and records platform built as a final-year project at the University of Management and Technology (UMT), Lahore. It provides separate Patient, Doctor and Admin portals for respiratory care.

> **Medical disclaimer:** PulmoAI is an educational project. It does not provide medical advice, diagnosis or treatment. AI-generated output is advisory only. Always consult a qualified healthcare professional.

**Backend repository:** [PulmoAI Backend](https://github.com/MuhammadZaeem500/pulmo-ai-backend). This app needs it running.

## Features

### Patient portal (`/patient/*`)
- Dashboard, profile and settings (theme, language, time zone, notifications, password change, account deletion)
- **AI Symptom Chatbot** with chat history, PDF and image attachments, specialist suggestions and in-chat appointment booking
- Voice in the chatbot: dictation, speak & send, and a hands-free two-way voice chat (recorded in the browser, then transcribed and spoken by the backend through ElevenLabs)
- Symptom tracker, medical history (records, consultations, recommended tests), prescriptions
- **Chest X-ray analysis** on the medical history page: four research categories, class probabilities, low-confidence doctor-review warning and toggleable Grad-CAM overlay (advisory only, pending physician review)
- Appointments with real availability slots, and a clinic and specialist finder
- Know Your Medicine: identify a medicine by shape and colour
- Direct chat with doctors (`/patient/chat`)

### Doctor portal (`/doctor/*`)
- Dashboard, patients, appointments, consultation notes, prescriptions and recommended tests
- Profile, weekly consultation hours and settings
- Direct chat with patients (`/doctor/chat`)

### Admin portal (`/admin/*`)
- Dashboard, analytics, reports and security
- User management, doctor verification and clinic management
- Notifications and settings

### Shared
- Sign-in and sign-up for each role, email verification (`/auth/verify`) and password reset
- Doctor sign-up with phone OTP (Firebase), licence upload and consultation hours, then a pending-verification screen
- English, Spanish, French, German and Urdu interface, with toast notifications for user actions
- Public pages: landing (`/`), `/help-center`, `/privacy`, `/terms`, `/cookies`

## Tech stack

| Technology | Purpose |
|---|---|
| [Next.js](https://nextjs.org/) 16.2 (App Router) | Framework and routing |
| [React](https://react.dev/) 19 and TypeScript | UI |
| [Tailwind CSS](https://tailwindcss.com/) 4 | Styling |
| [Firebase](https://firebase.google.com/docs/auth) JS SDK | Authentication: email and password, Google, GitHub, phone OTP |
| [Axios](https://axios-http.com/) | API client (`src/services/api.ts`) |
| [Lucide](https://lucide.dev/) | Icons |
| ESLint 9 (`eslint-config-next`) | Linting |

Translations, toasts, theming and auth state are built in-house: React context providers in `src/components/providers/` plus dictionaries in `src/i18n/`.

> `package.json` also lists `@mui/material`, `@mui/icons-material`, `@emotion/*`, `next-i18next`, `react-i18next`, `next-themes`, `react-router-dom`, `date-fns`, `date-fns-tz` and Playwright. **None of them are imported in `src/`.** `next-i18next.config.js` and `public/locales/` are likewise left over and unused at runtime.

## Project structure

```text
.
├── .github/workflows/ci-cd.yml   # Type check, lint, test and build on push/PR to main
├── amplify.yml                   # AWS Amplify Next.js SSR build spec
├── .nvmrc                        # Node 20 for Amplify/local tooling
├── .env.example                  # NEXT_PUBLIC_* variable template
├── docker-compose.yml            # inference + backend + frontend local stack
├── middleware.ts                 # Cookie-based role check (see Security notes)
├── next.config.ts                # Redirects: /help, /privacy-policy, /terms-of-service, /cookie-policy
├── public/                       # Static assets (and unused locales/)
├── research/                     # Reference notebooks + gitignored archives/ for weights
├── src/
│   ├── app/                      # App Router pages
│   │   ├── admin/                # analytics, clinics, dashboard, doctor-verification,
│   │   │                         # notifications, reports, security, settings, users
│   │   ├── auth/
│   │   │   ├── admin/            # sign-in, sign-up (gated), reset-password
│   │   │   ├── doctor/           # sign-in, sign-up (+ consultation-hours),
│   │   │   │                     # reset-password, pending-verification
│   │   │   ├── patient/          # sign-in, sign-up, reset-password
│   │   │   └── verify/           # Email verification link target
│   │   ├── doctor/               # appointments, chat, dashboard, notes, patients,
│   │   │                         # prescriptions, profile, settings, tests
│   │   ├── patient/              # appointments, chat, chatbot, clinics-specialists,
│   │   │                         # dashboard, know-your-medicine, medical-history,
│   │   │                         # prescriptions, profile, settings, symptom-tracker
│   │   ├── help-center/  privacy/  terms/  cookies/
│   │   ├── globals.css
│   │   ├── layout.tsx            # Theme → Locale → Toast → Auth providers
│   │   └── page.tsx              # Landing page
│   ├── components/
│   │   ├── admin/  doctor/  patient/   # Sidebars, auth banners, role-specific modals
│   │   ├── chat/                 # Doctor–patient ChatWorkspace
│   │   ├── chatbot/              # Older voice components (not used by the chatbot page)
│   │   ├── common/               # Cards, modals, notification bell and center
│   │   ├── landing/  legal/      # Landing page sections, legal page layout
│   │   ├── providers/            # AuthProvider, LocaleProvider, SettingsProvider,
│   │   │                         # ThemeProvider, ToastProvider
│   │   └── ui/                   # Toast, ConfirmationModal, LanguageDropdown, ThemeToggle
│   ├── hooks/                    # useToast, useStatusToasts (+ older voice hooks)
│   ├── components/vision/        # CxrAnalysisPanel (advisory CXR analysis)
│   ├── i18n/                     # en.ts, es.ts, fr.ts, de.ts, ur.ts, index.ts
│   ├── lib/                      # firebase.ts, error.ts, markdown.ts, vision.ts
│   ├── services/                 # One Axios service per feature
│   ├── test/                     # Vitest setup
│   └── types/
├── eslint.config.mjs
├── postcss.config.mjs
├── tsconfig.json
├── vitest.config.ts
└── package.json
```

## Prerequisites

- Node.js 20 or later (CI uses Node 20)
- npm
- The [PulmoAI backend](https://github.com/MuhammadZaeem500/pulmo-ai-backend) running, by default on `http://localhost:3000`
- A Firebase project with a **Web app** registered and Email/Password sign-in enabled. Enable Google, GitHub and Phone if you use those flows.

## Local setup

1. **Install dependencies.**

   ```bash
   git clone https://github.com/MuhammadZaeem500/pulmo-ai.git
   cd pulmo-ai
   npm install
   ```

2. **Create `.env.local`** in the project root with the variables below. Next.js loads it automatically, and `.gitignore` excludes all `.env*` files.

3. **Start the backend first** (it uses port 3000), then start this app:

   ```bash
   npm run dev
   ```

   With port 3000 taken by the API, Next.js picks the next free port and prints it (usually `http://localhost:3001`). To pin the port instead, run:

   ```bash
   npm run dev -- -p 3001
   ```

   Set the backend's `FRONTEND_URL` to this URL so email verification links point here.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Development server (`next dev --webpack`) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Type check (`tsc --noEmit`, also run in CI) |
| `npm test` | Vitest unit tests (`src/**/*.test.{ts,tsx}`) |

Integration tests run with Vitest, jsdom and Testing Library. `research/notebooks/` holds the four training notebooks as reference artifacts only; they are never imported at runtime. `docker-compose.yml` runs the inference service, backend and frontend with health checks and wires `INFERENCE_URL` for the backend. Stage checkpoints in the gitignored `research/archives/` directory and run `pulmo-ai-inference/scripts/export_models.py` before starting the inference service with real weights.

## Environment variables

Every variable here starts with `NEXT_PUBLIC_`. Next.js **inlines these values into the build**, so:

- **Restart `npm run dev` or rebuild** after changing any of them.
- **Never put a secret in them**, because they are visible to every visitor.

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Base URL of the PulmoAI backend. Default `http://localhost:3000`. | `http://localhost:3000` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Yes | Web API key from Firebase console → Project settings → Your apps | `AIzaSy…` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain | `pulmoai-12345.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Yes | Firebase project ID. It must match the backend's `FIREBASE_PROJECT_ID`. | `pulmoai-12345` |
| `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP` | No | Shows `/auth/admin/sign-up` only when `true`; any other value renders a 404. Keep it `false`. | `false` |

Example `.env.local` for local development (put in your own Firebase values):

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=pulmoai-12345.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=pulmoai-12345
NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP=false
```

### How admin sign-up is gated

Admin accounts are developer-only. Nothing on the public site links to `/auth/admin/sign-up`, and the page is protected in two layers:

1. **This app:** `src/app/auth/admin/sign-up/page.tsx` is a server component that calls `notFound()` unless `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP === "true"`. This only hides the form.
2. **The backend:** it independently guards `POST /auth/admin/sign-up`.
   - It returns **404** unless its own `ENABLE_ADMIN_SIGNUP=true`.
   - The form's "Admin bootstrap key" is sent as the `x-admin-bootstrap-key` header and must match the backend's `ADMIN_SIGNUP_SECRET`; otherwise the backend returns **403**.
   - With `NODE_ENV=production` and no secret configured, the backend refuses every request.

So exposing the page alone never lets anyone create an admin. The form shows a clear message for 404 (disabled) and 403 (wrong key). If the backend rejects the request, it also deletes the Firebase user it just created.

To create the first admin:

1. Set `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP=true` here, and `ENABLE_ADMIN_SIGNUP=true` plus `ADMIN_SIGNUP_SECRET` in the backend.
2. Restart both apps.
3. Sign up at `/auth/admin/sign-up` using the secret as the bootstrap key.
4. Set both flags back to `false` and restart both apps.

## Architecture

- **Providers:** `src/app/layout.tsx` wraps the app in `ThemeProvider` → `LocaleProvider` → `ToastProvider` → `AuthProvider`.
- **Authentication:**
  - Users sign in through Firebase (`src/lib/firebase.ts`). `src/services/auth.service.ts` then calls the backend (`/auth/sign-in`, `/auth/social-sync`, `/auth/*/sign-up`).
  - The session token is stored in `localStorage` and in `accessToken` / `userRole` cookies.
  - `src/services/api.ts` attaches `Authorization: Bearer <token>` to every request.
  - `AuthProvider` keeps the Firebase ID token fresh (`onIdTokenChanged`). The `admin`, `doctor` and `patient` layouts send signed-out users to the matching sign-in page.
- **API layer:** one service per feature in `src/services/`, all built on the Axios client. The chatbot page and the notification bell call `fetch` directly with the same base URL.
- **i18n:**
  - `LocaleProvider` exposes `t(key, fallback)`, `language`, `setLanguage`, `localeTag` and date and time helpers.
  - Dictionaries live in `src/i18n/{en,es,fr,de,ur}.ts`. `en.ts` defines the `TranslationKey` type, and the other four are typed `Record<TranslationKey, string>`, so a missing translation fails the type check.
  - The choice is saved in `localStorage` (`pulmoai-language`, `pulmoai-timezone`, `pulmoai-dateformat`) and synced across tabs.
  - The provider sets `<html lang>` and `<html dir>`. A right-to-left language added to `RTL_LANG_CODES` in `src/i18n/index.ts` switches the page to `dir="rtl"`.
- **Toasts:**
  - `useToast()` provides `success`, `error`, `warning`, `info`, `loading`, `update`, `dismiss` and `fromError`.
  - `fromError` turns an API error into a translated message: network, session-expired, server error, or the backend's own message.
  - Toasts stack at most 4 high, and identical toasts merge with a ×N counter.
  - `useStatusToasts()` turns a page's inline error and success messages into toasts.
- **Theme:** `ThemeProvider` stores the light or dark theme and the sidebar width per portal and per user in `localStorage`. In the patient portal, `SettingsProvider` also loads saved preferences from the backend.

## Deployment (Vercel -> AWS Amplify)

`.github/workflows/ci-cd.yml` runs on pushes and pull requests to `main` with Node 20: `npm ci --ignore-scripts`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. It does not deploy anything.

The app currently runs on Vercel and is set up to move to **AWS Amplify Hosting** with only environment/origin updates:

1. **Build spec:** `amplify.yml` is checked in. It uses Node 20 (`.nvmrc`), runs `npm ci --ignore-scripts` from the committed `package-lock.json`, then `typecheck`, `lint`, `test` and `build`, and publishes the Next.js SSR `.next` output. Keep dependency versions exact-pinned; do not replace `npm ci` with `npm install`.
2. **Amplify environment variables:** set the same `NEXT_PUBLIC_*` values as `.env.example` in the Amplify branch build settings. `NEXT_PUBLIC_API_URL` must be the Render backend HTTPS URL (no trailing slash); the shared Axios client in `src/services/api.ts` and `CxrAnalysisPanel` use it, with no hardcoded Vercel or backend URLs. All `NEXT_PUBLIC_*` values are inlined at build time, so re-deploy after changing them.
3. **Locales:** `CxrAnalysisPanel` strings go through `t(key, fallback)` and the `cxr*` keys exist in all five dictionaries (`src/i18n/{en,es,fr,de,ur}.ts`). The Vitest locale test enforces key parity, and `npm run typecheck` fails if a locale is missing a `TranslationKey`. The UI copy keeps AI output advisory and pending physician review. While the inference service runs in degraded mode (HTTP `503` / missing model weights), the panel renders a localized inline unavailable state and never shows a fabricated prediction.
4. **Backend origins while both hosts are live:** the Render backend allows `https://pulmoai.live` and `FRONTEND_URL` by default. Add the Amplify origin (`https://main.<app-id>.amplifyapp.com`) and any current Vercel deployment alias (for example `https://<project>.vercel.app`) to the backend's `CORS_ORIGINS` variable before cutting DNS over.
5. **DNS/hosting switch:** add the custom domain in Amplify and update DNS; set the backend's `FRONTEND_URL` to the custom domain when ready; add the Amplify/custom domain to Firebase console → Authentication → Settings → Authorized domains so popup and phone sign-in work. Remove the old Vercel alias from `CORS_ORIGINS` after cutover.
6. **Local/other hosts:** run `npm run build` and `npm run start`, or use `docker-compose.yml` from the repo root; `NEXT_PUBLIC_API_URL` is passed as a build arg and environment variable (default `http://localhost:3000`).

## Security notes

- **Public config:** `NEXT_PUBLIC_*` values are public. The Firebase web config is meant to be public; real access control comes from Firebase Auth and the backend's guards.
- **Route protection is client-side today:**
  - `middleware.ts` (role check on `/admin`, `/doctor`, `/patient` using the `accessToken` and `userRole` cookies) sits in the project root. Because this app uses a `src/` directory, Next.js only picks up middleware from `src/`, so it **does not currently run**.
  - Portal pages are protected client-side by the portal layouts and server-side by the backend's guards. To turn the middleware on, move it to `src/middleware.ts`.
  - Next.js 16 also deprecates the `middleware` file name in favour of `proxy`.
- **Token storage:** the session cookies are set from JavaScript, so they are not `HttpOnly`, and the token is also kept in `localStorage`. Treat XSS as a token-theft risk, and avoid rendering untrusted HTML. Chatbot markdown is escaped by `src/lib/markdown.ts`.
- **Admin sign-up:** keep `NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP=false` everywhere except while creating an admin.

## License

Copyright (c) 2026 PulmoAI contributors. All rights reserved.

This code is shared for viewing only. See [LICENSE](LICENSE) for details.

## Acknowledgements

Built as a final-year project at the University of Management and Technology, Lahore.
