# Sponsor Memo — Invest, Maintain, or Sunset

**Due:** Monday, Dec 14, 2026 at noon, New York time  
**Product:** Hire Grounds ([live app](https://jl7969-hiregrounds.onrender.com) · [Product Page](https://building-with-ai-f26.github.io/jl7969-hiregrounds/))  
**Builder:** Jackson Lu

---

## 1. Executive Call: `INVEST`

Invest. Hire Grounds cuts 30 to 45 minutes of coffee chat prep to under 10, an outside MBA student completed it unassisted on the live site, and its output scored 97/100 on a 10-case eval at about $0.035 per prep. Coffee chats are the first step toward the original goal: a free, one-stop shop that makes a busy MBA recruiting life easier, from networking to applications.

---

## 2. Real Usage & Evidence

- **Users & sessions (PostHog, last 7 days):** 26 active users, 56 sessions, 6 preps generated, and 5 thank-you emails drafted. These counts include my own testing and demo runs. An outside MBA student, Sheshu, completed the full workflow unassisted twice (Nov 30 and Dec 7); his replay is on the Product Page, with all typed text masked.
- **What worked in their hands:** with bare-bones input he found the prep flow intuitive and the output "very spot on," and he drafted a thank-you email without help.
- **Where they got stuck:** his replay shows him pausing in the Chat Tracker. He couldn't tell where the buttons were, and the three dates (reached out, last chat, follow up) confused him. The button layout was fixed the same day (main action first; Edit and Delete moved aside), and a thank-you option was added to the edit form at his request. The dates are still open, and simplifying them is the first item in the plan.

---

## 3. Total Cost of Ownership (TCO) & Unit Economics

| Cost Category | Actual Spend | Notes |
| :--- | :--- | :--- |
| **Coding Agent / Build Tokens** | $0 extra | Claude Code on my existing Claude subscription; no per-token charge. |
| **Runtime Inference / API Calls** | $5.53 | Claude Console total. About half was four 10-case eval runs. Avg **~$0.035 per completed prep** on Claude Sonnet 5.5 (switched from Opus 5.5 at ~$0.12, same quality on the eval) and ~$0.006 per thank-you email. |
| **Hosting & Infrastructure** | $0 | Render free tier, GitHub Pages, PostHog free tier. Claude spending cap: $3/month. |
| **Builder Hours** | 25 hrs | Across six weeks. |
| **Total Sprint Cost** | **$5.53 + 25 hrs** | |

**Keeping it free for students:** a student who preps 20 chats a month costs about $0.70. Optional one-time "support the run cost" payments ($5 covers about 140 preps) or a sponsorship from the MBA career office would cover inference and an always-on server (~$7/month) without charging students.

---

## 4. What Broke (and How You Recovered)

- **Rate limit leaked on the live site (security):** it passed locally but let one visitor through 16 times instead of 10 online. A temporary IP-check route showed Render sends requests through 3 proxies and the app trusted only 1. Fixed by trusting exactly 3; a new test proves faked IP headers can't dodge the limit.
- **Output quality (model behavior):** the eval caught what spot checks missed: 30 of 50 questions asked two things at once, and one email claimed the contact was "open to connecting." New fields and prompt rules raised the score from 77 to 96. Switching to Sonnet to cut cost dropped it to 92 (past jobs written as current), and three more rules brought it to 97.
- **Couldn't switch tabs (deterministic bug):** with no resume saved, the profile page blocked leaving: Continue was disabled and unsaved edits triggered a "Leave site?" prompt. Reproduced it, then made every tab reachable and saved edits automatically on leaving.
- **Live-only and ops issues:** the first live thank-you email ran its sentences together (a local stand-in model never showed this), so I added a prompt rule and a server-side spacing check. After a 26-second rollback test, Render quietly turned auto-deploy off and three pushes never went live; I caught it by checking the live files after each push.
- **Design misfire:** the first loading animation, a pot pouring brown coffee in dashes, read as something unappetizing. I replaced it with a clean purple HG cup that simply fills.

---

## 5. Risks & Next 30 Days

**Top risks**
- **Operational:** free hosting sleeps when idle (the first visit can take a minute); data lives only in each browser, so switching devices loses the profile and tracker; there's no alert if generations fail.
- **Security:** sign-in and Google Calendar mean storing personal data and OAuth tokens on a server (needs row-level security, minimal scopes, and an updated privacy note); prompt injection through pasted contact info (ignored and flagged today, and covered by the eval).
- **Cost:** the $3 cap fits testing, not real users; news search adds per-prep cost; every prompt or model change needs an eval re-run (~$0.35 on Sonnet).

**30-day plan**
1. **Week 1:** simplify the tracker dates (one last-contact date and an automatic follow-up), add sign-in with a database and row-level security, and move to always-on hosting with error alerts.
2. **Week 2:** Google Calendar: schedule chats and send invites from the tracker, with reconnect reminders landing in the calendar.
3. **Week 3:** company and industry news as an extra prep tab, each item linked to its source.
4. **Week 4:** optional feedback after each chat on what helped in the prep, saved as preferences that shape future preps; add these cases to the eval.

**After that:** a follow-up email for people who haven't replied, then resume and cover letter tailoring, then job search, toward the one-stop recruiting hub.
