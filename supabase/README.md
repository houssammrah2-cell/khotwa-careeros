# Supabase backend

**Status:** CareerOS V1 pilot uses Supabase Auth, PostgreSQL, and authenticated Edge Functions. The public site is static GitHub Pages. Manual bank-transfer orders are implemented; bank details and paid-mode activation remain intentionally off until configured.

## Active product flow

1. A candidate requests a passwordless email link.
2. The browser restores the authenticated session and sends the job posting and selected candidate evidence only when the candidate requests AI generation.
3. The Edge Function validates the session and input, enforces the per-user generation quota, asks the model for structured output, and checks evidence references.
4. The candidate sees cited evidence beside each requirement and can edit, copy, download, or explicitly save the generated kit.
5. For up to three core evidence gaps, Khotwa can ask focused questions; one answer-based regeneration is included with the same kit and introduces no second purchase.
6. Profile, kit, and order records are loaded only under the signed-in owner’s RLS policies.
7. A transfer reference is submitted for manual reconciliation. Only an administrator who confirms funds received can mark an order `paid`; the server then reserves one paid credit and consumes it after a successful kit generation.

The browser uses a Supabase project URL and publishable key only. Never put an OpenAI key, Supabase secret key, or service-role key in `src/config.js`, `dist/config.js`, or frontend code.

## Database

- `ai_generation_usage` stores daily counts, not job descriptions or candidate evidence.
- `candidate_profiles` stores one profile per authenticated user.
- `application_kits` stores explicitly saved inputs and outputs, with a per-user history.
- `payment_orders` stores a fixed 99 MAD order for one application kit, a transfer reference, and manual verification state. Users may read only their own rows; clients cannot mark their own orders paid.
- RLS is enabled on every public table. The profile and kit policies restrict all operations to rows whose `user_id` matches `auth.uid()`.
- The user-facing delete action removes the saved profile, saved kits, and this browser’s local application tracker. It does **not** delete the Supabase Auth identity; automated identity deletion remains a launch requirement.

The account tables are defined by `supabase/migrations/20261206114926_career_accounts_v1.sql`. The generation quota is defined by `supabase/migrations/20261204172000_generation_quota.sql`.

## Email authentication

In Supabase Authentication → URL Configuration, allow:

`https://houssammrah2-cell.github.io/khotwa-careeros/`

Confirm email delivery and the redirect in the dashboard. Browser sessions are persisted in local storage so a sign-in link can return to the site. If the link is requested during kit preparation, the current inputs are kept in browser storage for up to 30 minutes, then cleared when restored/saved or when the expiry timer runs.

## Edge Functions

- `generate-application-kit`, `create-bank-transfer-order`, and `submit-bank-transfer-reference` require JWT verification.
- CORS is restricted to the GitHub Pages origin by default.
- Payment functions read bank details only from server-side Edge Function secrets and return them only to an authenticated user with an order.
- Required secrets for showing transfer details: `BANK_TRANSFER_BANK`, `BANK_TRANSFER_HOLDER`, and `BANK_TRANSFER_RIB`. Optional: `BANK_TRANSFER_INSTRUCTIONS`.
- Set `AI_PAYMENT_REQUIRED=true` only after confirming account details, checking the transfer flow, and deciding to stop the free pilot. Leave it unset or `false` for free pilot generation.
- Never paste bank details or secret values into chat, browser code, or Git. Never ask customers for bank passwords, card data, or SMS codes.
- Manually verify funds in the bank account before setting an order to `status=paid` and setting `paid_at`. A user-submitted reference does not unlock a kit.

## Release status

The manual-transfer pilot has no automated payment provider or webhook. The 99 MAD one-time order covers one application kit and one optional answer-based refinement. It is not live until bank secrets are configured and paid mode is enabled. Before a paid launch, confirm commercial terms and refund handling, full Auth-account deletion, privacy review, AI/email cost limits, and real-candidate usability sessions.
