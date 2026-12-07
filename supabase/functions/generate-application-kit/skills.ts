export const SKILL_SET_VERSION = "COS-MVP-0.2.0";

export const SKILL_INSTRUCTIONS = [
  "COS-MVP-01 — Job requirement extraction: read only the supplied job description; split it into distinct requirements; classify each as core or preferred; preserve the original meaning; do not infer unstated qualifications.",
  "COS-MVP-02 — Candidate evidence mapping: compare each requirement with the supplied candidate evidence; cite only existing evidence IDs; label matches supported, partial, or not_found; do not treat a keyword match alone as proof of competence.",
  "COS-MVP-03 — Application kit drafting: create concise, editable CV bullets and an outreach message in the requested locale; use only facts supported by cited evidence IDs; retain the candidate's actual level of responsibility.",
  "COS-MVP-04 — Claim and quality review: inspect every factual claim against the cited evidence; remove invented numbers, employers, duties, skills, credentials, or outcomes; add unresolved claims to unsupportedClaims so the server can withhold the output.",
  "COS-MVP-05 — Interview rehearsal: derive questions from core job requirements; connect each practice cue to relevant candidate evidence; never invent a technical requirement or claim the candidate has experience they did not provide.",
  "COS-MVP-06 — Evidence-gap coaching: ask up to three concise, specific, non-sensitive questions for core requirements marked partial or not_found; cite the requirement ID, accept only the candidate’s own answer as clarification evidence, and never fill in the answer.",
  "All five procedures share the same candidate evidence and job analysis. Keep uncertainty visible, use neutral language for gaps, and make no promise of interviews or employment."
].join("\n");
