# Supabase backend

**Status:** CareerOS V1 pilot uses Supabase Auth, PostgreSQL, and the `generate-application-kit` Edge Function. The public site is static GitHub Pages. Checkout is not connected.

## Active product flow

1. A candidate requests a passwordless email link.
2. The browser restores the authenticated session and sends the job posting and selected candidate evidence only when the candidate requests AI generation.
3. The Edge Function validates the session and input, enforces the per-user generation quota, asks the model for structured output, and checks evidence references.
4. The candidate can edit, copy, download, or explicitly save the generated kit.
5. Profile and kit records are loaded only under the signed-in owner’s RLS policies.

The browser uses a Supabase project URL and publishable key only. Never put an OpenAI key, Supabase secret key, or service-role key in `src/config.js`, `dist/config.js`, or frontend code.

## Database

- `ai_generation_usage` stores daily counts, not job descriptions or candidate evidence.
- `candidate_profiles` stores one profile per authenticated user.
- `application_kits` stores explicitly saved inputs and outputs, with a per-user history.
- RLS is enabled on every public table. The profile and kit policies restrict all operations to rows whose `user_id` matches `auth.uid()`.
- The user-facing delete action removes the saved profile, saved kits, and this browser’s local application tracker. It does **not** delete the Supabase Auth identity; automated identity deletion remains a launch requirement.

The account tables are defined by `supabase/migrations/20261206114926_career_accounts_v1.sql`. The generation quota is defined by `supabase/migrations/20261204172000_generation_quota.sql`.

## Email authentication

In Supabase Authentication → URL Configuration, allow:

`https://houssammrah2-cell.github.io/khotwa-careeros/`

Confirm email delivery and the redirect in the dashboard. Browser sessions are persisted in local storage so a sign-in link can return to the site. If the link is requested during kit preparation, the current inputs are kept in browser storage for up to 30 minutes, then cleared when restored/saved or when the expiry timer runs.

## Edge Function

- Name: `generate-application-kit`
- Gateway JWT verification remains enabled.
- CORS is restricted to the GitHub Pages origin by default.
- Server-side configuration reads provider credentials from Edge Function secrets; secrets are not included in this repository.
- If the function reports that the service is not configured, check server-side secret names and provider limits in the Supabase dashboard. Do not paste secret values into chat or commit them.
- The function is active in the Supabase project. Confirm a successful generation through the public app as part of the pilot before inviting customers.

## Release status

The functional pilot has no checkout. The 99 MAD one-time price is still a hypothesis. Before a paid launch, complete provider onboarding, signed webhook handling, refunds/terms, email and AI cost limits, full Auth-account deletion, privacy review, and real-candidate usability sessions.
