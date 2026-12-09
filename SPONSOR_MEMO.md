# Sponsor Memo

**Product:** Hire Grounds ([live app](https://jl7969-hiregrounds.onrender.com) · [Product Page](https://building-with-ai-f26.github.io/jl7969-hiregrounds/)) · **Builder:** Jackson Lu · **Date:** Dec 2026

## 1. Executive Call: `INVEST`

Hire Grounds cuts 30 to 45 minutes of coffee chat prep to under 10, an outside MBA student completed it unassisted on the live site, and its output scored 97/100 on a 10-case eval at about $0.035 per prep. It's the first step toward a free, one-stop recruiting hub for MBA students.

## 2. Real Usage & Evidence

- **PostHog (last 7 days):** 26 active users, 56 sessions, 6 preps generated, 5 thank-you emails drafted (includes my own testing).
- **Outside tester:** an MBA student completed the full workflow unassisted twice; his replay is on the Product Page. He found the prep "very spot on" and the thank-you flow intuitive.
- **Where he got stuck:** the replay shows him pausing in the Chat Tracker, unsure where the buttons were and confused by its three dates. Buttons were fixed the same day; simpler dates are first in the plan.

## 3. Total Cost of Ownership

| Category | Spend | Notes |
| :--- | :--- | :--- |
| Build tokens | $0 extra | Claude Code on my existing subscription |
| API calls | $5.53 | About half on eval runs. **~$0.035 per prep** on Claude Sonnet 5.5 (Opus was ~$0.12 at equal quality) |
| Hosting | $0 | Render, GitHub Pages, and PostHog free tiers; $3/month Claude cap |
| Builder hours | 25 hrs | Six weeks |
| **Total** | **$5.53 + 25 hrs** | A student prepping 20 chats a month costs ~$0.70 |

**Staying free:** optional one-time "support the run cost" payments ($5 ≈ 140 preps) or career-office sponsorship would cover inference and always-on hosting (~$7/month).

## 4. What Broke and How I Recovered

- **Rate limit leaked online:** Render's 3 proxy hops let one visitor through 16 times instead of 10. Measured the hops, fixed the setting, and added a test against faked IP headers.
- **Output quality:** the eval caught double-barreled questions and one invented detail (77 → 96). Switching to Sonnet dropped it to 92; three prompt rules brought it to 97.
- **Bugs and ops:** the profile page blocked switching tabs without a resume (fixed with autosave on leaving); the first live thank-you email ran sentences together (prompt rule plus a server check); Render stopped auto-deploying after a rollback test (caught by checking live files).
- **Design:** the first loader, a pot pouring brown coffee, looked unappetizing, so I replaced it with a purple cup that fills.

## 5. Risks & Next 30 Days

**Risks:** free hosting sleeps and data lives only in each browser (operational); sign-in and Calendar will store personal data and OAuth tokens (security); the $3 cap and news search costs won't fit real usage (cost).

1. **Week 1:** simplify tracker dates, add sign-in with a secure database, move to always-on hosting with alerts.
2. **Week 2:** Google Calendar scheduling and invites from the tracker.
3. **Week 3:** company and industry news in the prep, with source links.
4. **Week 4:** optional post-chat feedback that tailors future preps; add those cases to the eval.

**Then:** follow-up emails, resume and cover letter tailoring, and job search.
