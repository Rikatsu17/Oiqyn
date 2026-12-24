# Oiqyn — How the Application Works

**Status:** describes the code in `backend/` and `frontend/`. Team review and supervisor
agreement on the changed rules are pending.

## 1. One request from click to database

```text
Browser (React, frontend/src)
   │  /api/... with a session cookie
   ▼
Vite dev server, which passes /api on ──► FastAPI (backend/app)
                                            routers/   HTTP: who asks, what shape
                                            services/  transactions and stored records
                                            domain/    scoring and recommendation rules
                                               │
                                               ▼
                                          PostgreSQL
```

`domain/` knows nothing about HTTP or the database. The rules most likely to change after the
supervisor's review are there, in two short files: `scoring.py` and `recommendation.py`.

## 2. The learner journey

| Step | Request | What is saved |
|---|---|---|
| Sign up or sign in | `POST /api/auth/register`, `/login` | User with an Argon2id hash; a session |
| Start the diagnostic | `POST /api/attempts` | An attempt and the exact scene versions in it |
| Answer eight scenes | none, a draft stays in the browser | nothing |
| Submit | `POST /api/attempts/{id}/submit` | Answers, results and the profile in one transaction |
| See the profile and next step | `GET /api/profile`, `/recommendation` | The decision and the reasons for it |
| Read a lesson | `POST /api/activities/{id}/complete` | A completion; the profile does not change |
| Practise | the same attempt requests | Answers and results; the profile does not change |
| Take the recheck | the same attempt requests | Answers, results and the updated profile |

The full request and response shapes are at <http://localhost:8000/docs> when the API runs.

## 3. Decisions worth explaining

| Decision | Reason |
|---|---|
| A scene counts only if the decision **and** the evidence are right | "Do not trust" alone is a coin toss. The evidence shows whether the learner saw the real sign. |
| Confidence is stored but does not change the score | Confidence is not knowledge. It is used to show blind spots: "sure" and not counted. |
| The API sends a scene without its answer key, variant or internal name | Otherwise the answer could be read in the browser's developer tools. |
| A skipped scene has `is_correct = NULL`, not `false` | Unknown is not zero (R1). |
| Two scored scenes per skill and a 70% target | Rules R1–R3 are unchanged. |
| A changed scene is a new row with a new version | Past attempts keep the wording and key they were scored with (FR-11). |
| Submitting locks the learner's row | Two parallel requests with the same attempt cannot be scored twice (NFR-02). |
| Sessions are stored on the server, and the cookie is `HttpOnly` | Signing out really ends the session, and page scripts cannot read the cookie. |
| Someone else's attempt returns 404, not 403 | The answer does not reveal that the attempt exists. |
| Each recommendation is stored with its input and candidates | The reason shown to the learner can be checked later (FR-07). |

## 4. What differs from the first pre-defense documents

These changes come from the paired-scene concept and **still need the supervisor's agreement**.

| Requirement | Change in the code |
|---|---|
| FR-03 | Questions are scenes. An answer has a decision, evidence and confidence. |
| FR-04 | The scoring rule needs both the decision and the evidence. |
| FR-05 | The rule is the same. The profile also shows confidence for each scene. |
| FR-06, FR-07 | No change: the 70/20/10 method, `recommendation-v0.1`, runs as specified in document 07. |

If the change is not accepted, the accounts, attempts, profile and recommendations stay. The
scoring rule is one function, `score_scene`.

## 5. Not built yet

- Content administration (FR-10). Until then, edit `backend/app/content/*.json` and run
  `python -m app.seed`. The command checks answer keys, pairs and prerequisite cycles.
- Bayesian Knowledge Tracing and ranking by confident errors.
- The FR-12 comparison command with 20 profiles. The baseline method is already in the code.
- Limits on repeated sign-in attempts, HTTPS deployment, and the NFR-05 load test.

## 6. Known limits

- The 24 scenes and six lessons are drafts written with an AI tool. Both team members need to
  check the wording and answer keys before anyone is assessed with them.
- Each skill has one recheck pair, so a second recheck shows the same scenes and may measure memory.
- Each skill has one reliable and one flawed scene in the diagnostic. A learner who notices this
  can guess the second decision, but still has to find the evidence.
