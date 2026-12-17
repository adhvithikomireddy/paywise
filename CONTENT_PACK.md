# PayWise AI — Content Submission Pack

Follow the steps below to publish your article, LinkedIn post, and YouTube demo video. All drafts below strictly follow the Hindsight Content Submission Guidelines (clean engineering framing, concrete details grounded in your repo, required links included).

---

## 1. 20 Article Title Ideas (Pick One or Riff on One)

1. Why I Stopped Trusting Stateless Invoice Agents With Hindsight
2. How I Added Persistent Vendor Memory Using Hindsight
3. How I Prevented Cross-Vendor Memory Leaks in Hindsight
4. Building an Audit-Safe Invoice Outbox for Hindsight
5. Why My Invoice Agent Needs Hindsight Before Approving Payments
6. How I Separated AI Guesses From Facts in Hindsight
7. Debugging Silent Auto-Approvals When Hindsight Goes Down
8. How I Grounded Hindsight Memory in ERP Purchase Logs
9. Stopping Repeat Vendor Surcharges With Hindsight and Groq
10. How I Built Idempotent Memory Ingestion With Hindsight
11. What I Learned Isolating Vendor Memory Banks in Hindsight
12. Why Deterministic Math Beats Prompts Before Hindsight Recall
13. How Hindsight Turned One Rejected Fee Into Guardrails
14. Fixing Duplicate Invoice Memory Writes With Hindsight Upserts
15. How I Tested Hindsight Outages Without Faking Clean History
16. Designing Multi-Bank Policy and Vendor Memory in Hindsight
17. Why Human Feedback Needs a Retry Outbox for Hindsight
18. How I Wired Hindsight Recall Into FastAPI Risk Scoring
19. From Stateless PDF Checks to Stateful Reviews With Hindsight
20. What BPI Purchase Logs Taught Me About Hindsight Design

*(Chosen title in [`article.md`](./article.md): **Why I Stopped Trusting Stateless Invoice Agents With Hindsight**.)*

---

## 2. Article Publishing Checklist (`article.md`)

Publish [`article.md`](./article.md) to **Dev.to**, **Medium**, **Hashnode**, **Substack**, or **LinkedIn Articles** (public URL):
- Add 2–3 screenshots before publishing:
  1. The **AI Review + Hindsight Memory Panel** (`frontend` running locally or on Vercel).
  2. Terminal output of `pytest -v` (60 passed) or `python -m data.hindsight_ingestion`.
  3. The Mermaid architecture diagram rendered from `README.md`.
- Confirm all 3 required links are intact in your published article:
  - `https://github.com/vectorize-io/hindsight`
  - `https://hindsight.vectorize.io/`
  - `https://vectorize.io/what-is-agent-memory`
- Tag **Code.in** when publishing if supported, then submit the article link to one of:
  - `https://reddit.com/r/llmdevs`
  - `https://reddit.com/r/sideproject`
  - `https://reddit.com/r/aiagents`
  - `https://reddit.com/r/aimemory`

---

## 3. Ready-to-Post LinkedIn Post (Under 800 Characters)

> Replace `[YOUR_ARTICLE_URL]` when posting your first comment, and **tag Code.in** in the post!

```text
Stateless AI agents forget yesterday's mistakes the moment a new request arrives.

In Accounts Payable, that means approving the same uncontracted vendor surcharge twice.

So I rebuilt our invoice review pipeline around Hindsight agent memory:

1. Isolate every vendor into its own memory bank—zero cross-vendor leakage.
2. Separate verified human decisions from unverified LLM predictions.
3. Commit reviewer feedback to SQL first, then retain in Hindsight via an idempotent outbox.
4. Never treat an unavailable memory service as a clean vendor history.

Before Hindsight: a repeat $150 rush fee looked like a mild one-off variance.
After Hindsight: recall surfaced the prior rejection + AP policy, raising risk from 55 to 78.

Repo: https://github.com/adhvithikomireddy/paywise

#AIAgents #AgentMemory #Hindsight #LLM #AI
```

**First Comment to Add Immediately After Posting:**
```text
Here's a link to Hindsight if you want to check it out: https://github.com/vectorize-io/hindsight

Full technical write-up: [YOUR_ARTICLE_URL]
```

---

## 4. 3-Minute YouTube Video Script + 5 Titles

### 5 YouTube Title Ideas
1. Why Stateless Invoice Agents Fail (And How Hindsight Fixes It)
2. Giving an Accounts Payable Agent Real Memory With Hindsight + Groq
3. Before vs After: Catching Repeat Vendor Surcharges Using Hindsight
4. How I Built Isolated Vendor Memory Banks in Python With Hindsight
5. Never Auto-Approve on Outages: Memory-Backed Invoice Reviews With Hindsight

### 3-Minute Screen-Recorded Script (Replace `[YOUR NAME]`)

**1. Quick Intro (0:00 – 0:30)**
- *On screen:* Open `README.md` architecture diagram and the PayWise AI React dashboard (`http://localhost:5173`).
- *Narration:* "Hi, I'm [YOUR NAME]. I built the AI agent and long-term memory layer for PayWise AI, a buyer-side Accounts Payable review system. Instead of letting an LLM approve invoices blindly, PayWise pairs deterministic purchase-order checks with Groq reasoning and Hindsight persistent memory so human decisions actually stick across future invoices."

**2. The Problem Without Memory (0:30 – 1:00)**
- *On screen:* Open `backend/app/services/groq_service.py` and show an invoice with an uncontracted rush fee on its first submission (`memory_influenced: false`).
- *Narration:* "Here's what breaks with stateless agents. When a vendor slips an uncontracted $250 rush fee onto an invoice, a stateless model only sees today's PDF. Even if your finance team rejects that exact fee today, next week the agent starts from zero and treats the same vendor like a brand-new relationship."

**3. Live Demo — Retain & Recall in Action (1:00 – 2:30)**
- *On screen:*
  1. Show `backend/app/services/hindsight_service.py` (`build_vendor_bank_id` and `retain_verified_resolution`).
  2. In the PayWise UI (**Upload Invoice** → **AI Review**), upload `03_unsupported_charge.pdf` from `backend/scripts/sample_pdfs/` and run **AI Analysis** (`/api/agent/analyze`). Point out `memory_influenced: false`.
  3. Click **Resolve Exception** (`/api/exceptions/{id}/resolve`), pick **Reject**, enter a verified reason, and submit. Show the terminal/DB confirming `hindsightStatus: RETAINED`.
  4. Upload a second invoice for the same vendor with another unsupported charge and click **AI Analysis** again. Show `HindsightMemoryPanel` now populated with the prior rejection + Company Policy AP-402, `memory_influenced: true`, and the elevated risk score.
  5. Briefly show `GET /health/details?live=true` and `python -m data.hindsight_ingestion` for BPI Challenge 2019 historical logs.
- *Narration:* "Watch what happens in real time. Each vendor gets an isolated Hindsight bank—`paywise-vendor-{vendor_id}`—plus a shared company policy bank. On the first invoice, Hindsight has no history yet. I reject the uncontracted fee as a finance reviewer, which commits to our database first and retains the verified decision in Hindsight. Now when the next invoice from that vendor arrives, Hindsight recalls the exact prior rejection and policy rule, feeds it to Groq, and immediately escalates the risk score with full evidence."

**4. Key Takeaway (2:30 – 3:00)**
- *On screen:* Show `backend/tests/test_workflow.py` and `pytest -v` passing (60 passed).
- *Narration:* "The biggest surprise building this was how critical memory isolation and honest fallbacks are. Never mix vendor banks, never store unverified AI guesses as facts, and never treat an unavailable memory service as a clean vendor history. Check out the repo in the description—thanks for watching!"

---

## 5. Nano Banana 16:9 YouTube Thumbnail Prompt

```text
Create a high-contrast 16:9 YouTube thumbnail for a developer engineering video.
Left side: clean portrait cutout of the engineer looking confident toward the center.
Right side: dark slate developer UI card showing an invoice alert split into BEFORE (Risk 55 - No Memory) and AFTER (Risk 78 HOLD - Hindsight Recalled Prior Rejection) with bold crisp typography: "STATELESS AGENTS FORGET".
Accent colors: deep navy #0F172A, emerald green #10B981, warning red #EF4444. Minimalist, sharp, modern tech aesthetic, zero clutter, readable at small mobile sizes.
```
