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

## 5. Diagnostic model: Bayesian Knowledge Tracing

The model answers a different question from the 70% rule: how likely is it that the learner has the
skill, given that people guess and slip? It is in `backend/app/domain/mastery.py`, configuration
`bkt-v0.1`.

| Parameter | Value | Meaning |
|---|---|---|
| Prior | 0.40 | Chance of having the skill before any answers |
| Guess | 0.15 | Chance that a scene counts without the skill |
| Slip | 0.15 | Chance that a scene does not count despite the skill |
| Learn | 0.15 | Chance of learning the skill during one practice |

These four numbers are **assumptions made for the prototype**. They were not learned from data and have not
been reviewed by the supervisor.

**Example.** The start is 0.40. After one counted scene the estimate is
0.40 × 0.85 / (0.40 × 0.85 + 0.60 × 0.15) = 0.79. After the second it is 0.96. One counted scene
and one missed scene bring it back to 0.40.

How it differs from the textbook version:

- The chance to learn is applied after a practice attempt, not after every answer, because feedback
  comes only at the end and a diagnostic is not a lesson.
- A scene counts once. After its feedback, a repeated answer shows memory.
- Confidence is not used. It stays a separate signal for blind spots.

The estimate is shown on the progress page. It changes neither the skill status nor the
recommendation. It is recalculated from saved answers on each request, so new parameters need no
database change.

**Do the parameters matter?** `python -m app.bkt_check` takes all 81 possible diagnostic results
and puts the estimate into the 70/20/10 formula. With the chosen parameters the recommended
activity is the same as with the 70% rule in all 81 cases. With 26 other parameter sets the choice
changes in 0 to 29 cases. So with two scenes per skill the model adds a clearer estimate, not
better recommendations, and the parameters need review before it is used for ranking.

## 6. Not built yet

- Content administration (FR-10). Until then, edit `backend/app/content/*.json` and run
  `python -m app.seed`. The command checks answer keys, pairs and prerequisite cycles.
- Ranking by mastery and confident errors. The mastery estimate is shown but not used yet.
- The FR-12 comparison command with 20 profiles. The baseline method is already in the code.
- Limits on repeated sign-in attempts, HTTPS deployment, and the NFR-05 load test.

## 7. Known limits

- The 24 scenes and six lessons are drafts written with an AI tool. Both team members need to
  check the wording and answer keys before anyone is assessed with them.
- Each skill has one recheck pair, so a second recheck shows the same scenes and may measure memory.
- Each skill has one reliable and one flawed scene in the diagnostic. A learner who notices this
  can guess the second decision, but still has to find the evidence.

## 8. Interface

The look follows the idea of the project: a field of vision with blind spots.

| Rule | Reason |
|---|---|
| Blue and white are what the learner can see. Orange is only a blind spot: "sure" and not counted. It is never a button or decoration. | One colour has one meaning on every screen. Blue and orange also stay different for people with colour vision deficiency. |
| The first screen is the classic blind spot test. The page never hides the dot. | The visitor's own eye does it, so the idea is felt before it is explained. |
| Each quarter of the map is a skill. A white quarter has reached its target. The surer the answer, the closer its dot is to the centre. | The state of four skills and the main problem are visible at a glance. The same facts are written as text below the map (NFR-03). |
| Large movements take up to half a second and change only `transform` and `opacity`. | The browser can run them on the graphics processor, so they stay smooth on a weak phone. |
| If "reduce motion" is on in the system, nothing moves. | Movement makes some people feel unwell. |

| Where | What |
|---|---|
| `frontend/src/styles/tokens.css` | Colours, font and timing. Change them here and every screen follows. |
| `frontend/src/components/VisionMap.tsx` | The map. The same component is on the landing page and on the home page. |
| `frontend/src/pages/landing/` | The landing page: the test, one scene to try, the map step by step. |
| `frontend/src/styles/learning.css` | Scenes, feedback, lessons and progress. They have the new colours; their layout is the next step. |

The example scene on the landing page is made for that page and is not in the diagnostic, so trying
it does not give away an answer.
