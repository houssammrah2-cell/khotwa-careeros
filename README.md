# Khotwa CareerOS

Khotwa is a multilingual career-preparation product for recent graduates in Morocco. The first functional pilot turns one real job posting and candidate evidence into an editable application kit.

## V1 pilot status

- **Hosted app:** https://houssammrah2-cell.github.io/khotwa-careeros/
- **Sign-in:** passwordless email link through Supabase Auth.
- **AI generation:** authenticated Edge Function with a per-user daily quota and evidence-grounded output.
- **Candidate profile:** reusable profile; saved only after the user chooses **Save to my account**.
- **Application kits:** editable, copyable, downloadable, and saved only after the user chooses **Save this kit**.
- **Languages:** French, Arabic, and English.
- **Application tracker:** stored locally in the current browser.
- **Payments:** not connected. The 99 MAD one-time price remains a launch hypothesis, not a live offer.

The app is a functional pilot. It is not yet a paid launch: checkout, full Auth-account deletion, and real-customer usability review remain open.

## Project structure

- `src/index.html` — source frontend.
- `dist/index.html` — GitHub Pages frontend.
- `src/config.js` and `dist/config.js` — browser-safe Supabase URL and publishable key.
- `supabase/functions/generate-application-kit/` — server-side AI generation.
- `supabase/migrations/` — quota and account-owned storage tables.
- `docs/` — product architecture, profile schema, and API contract.

## Data and security

- Account profile and generated kits are persisted only after an explicit save.
- RLS policies limit profile and kit rows to their authenticated owner.
- The delete action clears saved profile/kits and the local tracker on this device. It does not delete the Supabase Auth identity.
- Kit inputs are temporarily kept in this browser for up to 30 minutes while a user follows a sign-in email link; the draft is removed when restored or saved.
- The browser receives only the Supabase project URL and publishable key. OpenAI and Supabase secret keys must remain in server-side function secrets.
- Generated text is a draft; candidates must verify each claim before using it.

See [the Supabase guide](supabase/README.md) for backend configuration and remaining launch requirements.
