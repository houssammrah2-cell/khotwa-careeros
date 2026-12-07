# CareerOS MVP scope and backend contract

**Status:** implementation contract for the first functional pilot. The web app includes magic-link sign-in, an authenticated AI function, explicit profile/kit saves, and owner-only database policies. Checkout and full auth-account deletion are not live.

## Product unit

**One real vacancy + the candidate’s real evidence → one editable application kit, with one evidence-based refinement included.**

The first kit contains:

1. A short job-requirement map.
2. Candidate evidence matched to each requirement, with cited proof shown beside the match and gaps clearly marked.
3. Up to three targeted questions for core gaps; the candidate can answer and regenerate once using those answers as new evidence.
4. CV bullet and outreach-message drafts tied to evidence.
5. Three interview-practice questions based on the same job and candidate evidence.

The included refinement is limited to one follow-up generation per kit. It adds no new purchase; daily AI quota still applies. Candidate answers are treated as unverified evidence and remain editable.

The first market remains recent graduates in Morocco. The interface and generated text support French, Arabic, and English. The user supplies a job posting; automatic job-board collection is out of scope.

## Build now / defer

### Build for the pilot

- One guided application workflow.
- A minimal candidate profile containing only relevant experience, skills, and constraints.
- Clear evidence references for generated claims.
- Editable output with copy and text download.
- Per-user generation limits; aggregate funnel analytics that omit candidate text remain a follow-up.
- Email sign-in and explicit cross-device profile/kit saves, with a clear saved-data deletion action.
- A small, manually reviewed pilot.

### Defer until customer evidence supports it

- Eight separate agents or multi-agent orchestration.
- Job-board scraping and automatic opportunity discovery.
- CV file upload or persistent CV storage.
- Automated billing and paid advertising until merchant onboarding and demand are verified.
- The full library target of 20 skills, 50 templates, and 300 interview exercises.
The Master Agent should initially be one versioned orchestration prompt calling a small number of skills. This keeps latency, cost, and failure handling manageable.

## Initial skill set

| ID | Skill | Required behavior |
|---|---|---|
| COS-MVP-01 | Job requirement extraction | Convert the supplied job text into distinct, prioritized requirements; keep extracted facts separate from interpretation. |
| COS-MVP-02 | Candidate evidence mapping | Link each requirement to one or more candidate evidence IDs; mark unsupported and partial matches instead of filling gaps. |
| COS-MVP-03 | Application kit drafting | Draft CV bullets and outreach using only mapped evidence; preserve the candidate’s chosen language and tone. |
| COS-MVP-04 | Claim and quality review | Reject invented metrics, employers, duties, certifications, and outcomes; flag ambiguous or unsupported wording. |
| COS-MVP-05 | Interview rehearsal | Generate role-specific questions and practice cues from the job requirements and the same verified evidence. |
| COS-MVP-06 | Evidence-gap coaching | Ask up to three focused, non-sensitive questions only for core partial or unsupported requirements; accept candidate answers as new evidence, never as model-invented facts. |

These are execution procedures. They should not be marketed as a large prompt library.

## API contract: generate one application kit

### Request

```json
{
  "locale": "fr",
  "job": {
    "title": "Analyste junior",
    "organization": "Optional",
    "description": "Text supplied by the candidate"
  },
  "candidate": {
    "targetRole": "Analyste junior",
    "constraints": ["Based in Morocco", "Open to relocation"],
    "evidence": [
      {
        "id": "ev-01",
        "type": "project",
        "context": "A real project or responsibility",
        "action": "What the candidate personally did",
        "result": "Only a result the candidate can verify",
        "skills": ["Excel", "Risk analysis"]
      }
    ]
  }
}
```

Supported locale values: `fr`, `ar`, `en`. Personal identifiers are not required. The frontend should warn candidates not to paste national ID numbers, home addresses, or other sensitive information.

### Response

```json
{
  "requirements": [
    {
      "id": "req-01",
      "text": "Requirement extracted from the supplied job",
      "priority": "core",
      "support": "supported",
      "evidenceIds": ["ev-01"]
    },
    {
      "id": "req-02",
      "text": "Evidence of a specific skill",
      "priority": "core",
      "support": "partial",
      "evidenceIds": ["ev-01"]
    }
  ],
  "followUpQuestions": [
    { "requirementId": "req-02", "question": "Can you share a specific example that shows this skill?" }
  ],
  "cvBullets": [
    {
      "text": "Editable draft based on candidate evidence",
      "evidenceIds": ["ev-01"]
    }
  ],
  "outreachDraft": {
    "text": "Editable draft",
    "evidenceIds": ["ev-01"]
  },
  "interviewPractice": [
    {
      "question": "Role-specific question",
      "evidenceIds": ["ev-01"],
      "practiceCue": "A short structure for answering"
    }
  ],
  "quality": {
    "unsupportedClaims": [],
    "missingEvidence": ["req-02"],
    "reviewRequired": true
  }
}
```

Allowed support values: `supported`, `partial`, `not_found`. `followUpQuestions` may contain up to three entries and must reference a core requirement marked `partial` or `not_found`; the UI provides one optional refinement per kit. The candidate’s answers are sent with the original evidence, validated, cited, and never invented by the model. Every generated candidate claim must point to evidence IDs. If no evidence supports a requirement, the service must mark the gap and ask for more information or leave it out.

### Errors and operating limits

- `400`: invalid shape, unsupported locale, or oversized input.
- `429`: pilot quota or abuse limit reached.
- `502`: model provider failure; do not return partially fabricated output.
- Do not log raw job text, CV text, or candidate evidence.
- Validate both the request and model response against a schema.
- Keep model credentials in server-side secrets; never ship them in frontend JavaScript.
- Require a valid signed-in session for generation and retain server-side daily quotas, origin checks, and request-size limits. Do not expose the generation function to anonymous callers.

## Initial backend shape

- Keep GitHub Pages as the marketing site and static frontend during the pilot.
- Add one server-side function for kit generation; do not split it into microservices.
- Use Supabase PostgreSQL for account-owned profiles and application-kit history. Row Level Security restricts each record to its owner.
- Persist profile and generated-kit text only after an explicit save. The account UI can delete saved profiles/kits and the device-local tracker; automated deletion of the Supabase Auth identity remains a pre-launch task.
- Keep provider credentials in server-side function secrets; only the project URL and publishable key belong in browser config.
- Keep payment separate from generation: create checkout server-side, grant access only after a verified provider webhook.
- Research and confirm a Morocco-available merchant account, fees, refunds, and settlement before selecting a checkout provider.

## First-party measurement

Allowed aggregate event names:

- `demo_play`
- `kit_start`
- `kit_complete`
- `kit_export`
- `real_application_used` (only after the user reports it)
- `purchase_confirmed`

Do not include job descriptions, candidate text, email addresses, or CV content in analytics events. Track campaign source and event counts only where consent and the chosen analytics setup permit it.

## Release gates

1. Five usability sessions: find repeated confusion and fix it.
2. Next pilot cohort: observe real kit completion and use on actual applications.
3. Paid pilot: measure purchases and support time, not only stated interest.
4. Pilot expansion: review real, consented outputs and support requests before widening access.
5. Full account deletion: add and verify deletion of the Auth identity as well as saved rows.
6. Checkout release: complete provider onboarding, webhook verification, refund handling, and the terms/privacy copy.

These are product gates for this project, not industry benchmarks or a promise of hiring results.
