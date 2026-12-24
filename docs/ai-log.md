# Oiqyn — AI Use Log

This log records AI tools used in the Oiqyn capstone project, what they were
used for, and which files they affected. Every AI-assisted output is reviewed
by the students before it is used. The last column shows who reviewed it, or that
the review is still pending.

## Summary

| Date | Tool | Purpose | Affected work | Reviewed by |
|---|---|---|---|---|
| 12 Dec 2026 | Claude (Anthropic), Claude Code | Change the PA1 report draft in the required section order from existing analysis that were given by Rassul Sakenov; draft comparison tables. | docs/pa1-report.md, PA1 report (.docx), Week 1 charter (.docx), this log | Rassul Sakenov |
| 20-24 October 2026 | [ChatGPT] | [Structuring the literature review and supervisor feedback] | docs/03-literature-review.md | Rassul Sakenov |
| 24 Dec 2026 | Claude (Anthropic), Claude Code | Write the first version of the web application, its tests, draft scenes and lessons, and the architecture notes, from the project documents and the concept chosen by Daniyal Adilbekov. | backend/, frontend/, compose.yaml, .github/, docs/12-architecture.md, README.md (run section), this log | Pending: Daniyal Adilbekov, Rassul Sakenov |
| 25 Dec 2026 | Claude (Anthropic), Claude Code | Design and build a new interface for the landing page, sign-up, sign-in and home page; update the browser tests; move the local database to a free port. | frontend/, compose.yaml, .github/workflows/ci.yml, backend/.env.example, backend/app/config.py, backend/tests/conftest.py, docs/12-architecture.md (section 8), README.md (phone section), this log | Pending: Daniyal Adilbekov, Rassul Sakenov |
| 24-25 Dec 2026 | Claude (Anthropic), Claude Code | Add the Bayesian Knowledge Tracing estimate, its tests and the parameter check. | backend/app/domain/mastery.py, backend/app/bkt_check.py, progress page, docs/12-architecture.md (section 5), this log | Pending: Daniyal Adilbekov, Rassul Sakenov |

## Key prompts

### 2026-12-12 — PA1 report (Claude Code)

> I need to do a bit of structure from the draft. [Attached: PA1_Capstone.docx —
> the PA1 assignment brief.] https://github.com/Rikatsu17/Oiqyn/tree/main/docs
> this link to the github can I deliberately commit to main?.

What the tool did: read the PA1 draft brief and the repository documents, made
existing content onto the five required PA1 sections, and structred the report. Unsupported statements were removed after
review.

###  — Literature review (ChatGPT)

> (prompt not saved) Asked for help to Structuring the literature review with supervisor feedback]

What we did with the result: structuring the literature review with supervisor feedback
the analysis ourselves.

### 2026-12-24 — Web application (Claude Code)

> в общм сейчас мне нужно сделать думаю в целом веб приложение, закончить его функционально и визуально.

What the tool did: wrote the backend, interface, tests, 24 draft scenes and six draft lessons.
What still needs the team: review the code, check every scene and answer key, and agree the
changed requirements with the supervisor.

### 2026-12-25 — New design (Claude Code)

> хочу чтобы оно было подходящим и для телефонов и для пк, дизайн был очень красивым и визуально были анимации, используй технологии которые были прописаны. [...] не делай дизайн как у прототипа, сделай совсем другое, чтото намного профессиональнее.

What the tool did: proposed the "field of vision" look, rebuilt four screens, kept the server code
and the learner journey, and found the fraud figure on the landing page with its source.
What still needs the team: review the code, try the site on real phones, and check the source of the
figure.

AI tools did not generate survey responses, interview findings or supervisor
feedback; those come from the team's own research records and supervisor response.
