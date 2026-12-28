# W4 Smart Auto-Routing Diagnostic & Lead Hub — Design Spec

**Date:** 2026-12-28
**Status:** Draft — awaiting approval before implementation

## 1. Intent & Why

The current `#builder` section looks cluttered (wrapped chip row, raw matched-keyword debug pills, awkwardly concatenated summary text, no progressive feel, and no real utility or lead handoff). W4's primary business goal for this section is to **capture qualified business leads by giving real value first** — regardless of whether a visitor pastes a website link, describes a bottleneck, or asks for a new system.

Instead of restricting visitors to *"check my site only"* or relying on a gimmicky chatbot, W4 will provide **one clean command bar that automatically detects what the visitor needs**, routes them into **the right auditor/tool out of 5**, streams a crisp executive summary, and invites them into a calm next step with W4.

## 2. Goals, Non-Goals & Anti-Goals

**Goals:**
- One uncluttered input box on the homepage (max 3 short clickable examples on a **single row** — never wrapping into messy stacks).
- Automatic detection of **URL/domain vs. problem/goal** routing into **5 distinct interactive auditors/tools**.
- Smooth **progressive/streaming step reveal** (respecting `prefers-reduced-motion: reduce`).
- Dedicated **`report.html` full report view** (URL-hash encoded so results are shareable and printable) that keeps the homepage serene.
- Built-in **zero-pressure lead invite** (*"Want W4 to walk through your top 2 fixes?"*) with **Copy summary** + **Send brief / book review** handoff (configurable via `window.W4_CONTACT` and optional Worker endpoint).
- **100% honest Day 1 operation on GitHub Pages** (real live DNS/RDAP checks where CORS allows; transparent labels on estimates/readiness checks) with a **drop-in Cloudflare Worker (`worker/audit-api.js`)** for live PageSpeed Insights, HTML/SEO/robots inspection, Workers AI streaming summaries (`10,000 Neurons/day` free), and optional lead capture.

**Non-Goals:**
- Not a generic conversational chatbot ("Hi, how can I help you today?").
- No login wall, no forced email gate before showing the result.
- No invented uptime numbers, fake PageSpeed scores, fake revenue guarantees, or fake client logos.

**Anti-Goals (would make this a failure even if it works technically):**
- Exposing raw regex/keyword match pills or internal scoring to visitors.
- Showing a dead spinner for 10+ seconds or faking "AI scanning" when running locally.
- Breaking the homepage's calm visual framing or mobile responsiveness (`320px–1920px`).

## 3. Approaches Considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| **A. URL-only Website Check (`shoris.tech/check` style)** | Super clean and credible, but leaves visitors *without* a live site (or with workflow/Excel problems) stuck with nothing to do. | Too narrow for user's goal. |
| **B. Pure AI Chatbot / Free-Text Brief** | Flexible for any input, but contrarian B2B research shows ungrounded AI chatter lowers trust and carries hallucination/cost risk. | Rejected as standalone. |
| **C. One Smart Auto-Routing Input → 5 Auditors + Dedicated `report.html`** | Keeps the homepage razor-clean while handling *any* input (URL, prompt, bottleneck, or vague greeting). Pairs real diagnostics with interactive estimators and clean lead capture at ~\$0/mo. | **Recommended (selected direction).** |

## 4. The 5 Auto-Detected Auditor / Tool Modes

| Trigger Example | Detected Mode | Live / Interactive Output | Primary Lead Handoff |
| --- | --- | --- | --- |
| `myclinic.com`, `https://shop.in` | **1. Website, Mail & Trust Audit** | Progressive checks: **DNS Mail Health (MX / SPF / DMARC)** via free DoH DNS (real live check!) + **Domain Registration/Expiry** via RDAP (when CORS permits) + **HTTPS / Speed / SEO / AI-Crawler check** (full live via Cloudflare Worker + free PageSpeed Insights API; clear *"Connect Worker for live PSI"* note on GitHub Pages) | *"Get a 2-minute teardown of your top 2 fixes"* |
| `"we waste hours on WhatsApp / quotes / follow-ups"` | **2. Time-Leak & Automation Calculator** | Interactive 3-slider estimator pre-set to their bottleneck (*weekly inquiries · minutes per manual follow-up · team hourly cost*), computing transparent **estimated hours/month reclaimed** — clearly labeled *"Estimate"* | *"Turn this workflow automatic with W4"* |
| `"dental booking site"`, `"online bakery store"` | **3. Conversion & Launch Readiness Check** | Tailored 6-point interactive audit checklist matched to their business type (*mobile CTA, trust signals, booking/checkout friction, instant confirmation, tracking, backups*) — user toggles what they already have to calculate a live readiness score | *"Scope the fastest path to launch"* |
| `"slow website"`, `"not ranking on Google"`, `"AI can't find us"` | **4. Speed, SEO & AI-Visibility Audit** | If a domain is included, runs live Domain/Mail checks alongside it; otherwise launches interactive diagnostic scoring Core Web Vitals, mobile UX, metadata, structured data, and `robots.txt` / AI crawler readiness | *"Fix the biggest visibility leak first"* |
| `"Excel sheets"`, `"site keeps crashing"`, `"need CRM / backups"` | **5. Systems & Reliability Risk Audit** | Interactive 5-point operational risk check (*single-point spreadsheets, manual handoffs, off-site backups, downtime alerts, shared passwords*) showing highest risk area first | *"Stabilize this before peak traffic"* |
| `"hello"`, `"hi"`, empty / ambiguous | **Graceful 3-Click Guided Path** | Calm 3-step button selector (*Has a website / Starting fresh / Fixing manual work*) — never dumps garbage or robotic fallbacks | Routes straight into Modes 1–5 |

## 5. UX Flow (Homepage → `report.html`)

1. **Homepage (`#builder`):**
   - Calm heading: *"Paste your link or describe what's slowing you down."*
   - Single sleek command bar (`<input>`/`<textarea>` + `Analyze →` button).
   - **3 short single-row quick-try links** underneath (guaranteed no wrap on desktop): `try a domain` · `automation hours` · `booking launch`.
   - When submitted: smooth **3-step inline progress stream** (~900ms on local modes, real async steps on live DNS/Worker calls), then opens a compact executive preview card with **"Open full report & fixes →"** (links to **`report.html#<encoded-state>`**) or auto-navigates cleanly for URL audits.
2. **Report Page (`report.html`):**
   - Shares W4's exact typography, local WOFF fonts, dark/paper palette, and top nav (`← Back to W4`).
   - Displays: **Mode badge** · **Score / Estimate** · **Check-by-check breakdown** · **Concise executive summary** (Workers AI streamed when configured, deterministic plain-English summary otherwise) · **Top 3 prioritized next steps** · **Copy summary** button · **Share link** button · **Zero-pressure lead invite card** (optional email + domain + short note form ready for Cloudflare Worker / `mailto:` fallback — zero fake "submitted!" deception!).
3. **Cloudflare Worker (`worker/audit-api.js`):**
   - `POST /api/audit` → runs **PageSpeed Insights API** (free 25k/day with key), **DoH DNS (MX/SPF/DMARC)**, **HTML meta/HTTPS/robots.txt check**, optional **Cloudflare Workers AI** (`10k Neurons/day` free) 3-bullet JSON summary grounded strictly in measured results.
   - `POST /api/lead` → validates email/domain/summary and logs or forwards to configured notification webhook/email binding.
   - CORS-configured, input-validated, rate-safe, **zero secrets committed to Git**.

## 6. Verification Plan & Calls Made

- **Builder calls (mine unless you override):**
  - Keep `#builder` as one clean command bar + 3 quick-try chips on desktop (zero stacked chip clutter).
  - Use **real free DoH DNS (`cloudflare-dns.com` / `dns.google`)** on Day 1 for domain audits while being explicit that full PageSpeed/HTML/AI summaries activate once the Cloudflare Worker is connected.
  - Encode report state in the URL hash (`report.html#...`) so every report is shareable and bookmarkable with zero database cost.
  - Maintain **100/100/100/100 Lighthouse** (Accessibility, Best Practices, SEO, Agentic Browsing), **WCAG AA contrast**, **44px touch targets**, **0 console errors**, and full **`prefers-reduced-motion: reduce`** support across `320px–1920px`.
  - Add cache-busting query versions (`?v=3`) on CSS/JS so browsers never serve stale files.
