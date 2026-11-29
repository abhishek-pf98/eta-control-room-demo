# ETA Control Room

**Live demo: [etademo.vercel.app](https://etademo.vercel.app)**. Every deal, broker and number in the demo is made up.

A tablet-first "control room" for a search-fund acquisition search: one screen that shows outreach, NDAs, CIMs, bids and deadlines, so the searcher doesn't have to stitch Notion tables and Drive folders together every morning.

I built it as the product owner of my own search. The real version runs privately on my Notion workspace and is gated because the CIMs are under NDA. This repo is the public copy, wired to a synthetic dataset.

![Today](docs/today.jpg)

## The problem

An ETA search produces a lot of semi-structured exhaust:

- Hundreds of broker listings inquired on, each moving through *inquiry → NDA → CIM*, or going quiet.
- A pipeline of CIMs where most deals get passed on quickly and a handful go to IOI or LOI with hard deadlines.
- Financials that brokers often **don't disclose**, such as the asking price or earnings.

The data already lived in two Notion databases, kept up to date by automation agents and by hand. What was missing was a way to see the funnel, the market and the next action at a glance, especially on a tablet.

## Product decisions

| Decision | Why |
|---|---|
| **Read-only.** Notion stays the system of record. | Agents and manual edits already write to Notion. A second editable surface would create sync bugs and double entry. |
| **"Undisclosed" is a first-class state, not an error.** | Missing financials are normal in lower middle market deals. Charts exclude those deals and *say how many* they left out, rather than plotting zeros or hiding the gap. |
| **Every number is tagged `CIMs` or `Outreach`.** | User feedback: "is this median multiple from the CIMs I received or from everything I reached out to?" Two populations, two labels, everywhere. |
| **A "Waiting on" panel, not a separate tracker.** | The only part of NDA→CIM tracking that matters day to day is *what's stuck*: NDAs to sign, and signed NDAs with no CIM after 7+ days. Oldest first. |
| **The board shows all 10 statuses, with collapsible columns.** | Most deals end up "Passed". Showing that column makes the screening rate visible, and collapsing it keeps the active deals in focus. |
| **No new fields to backfill.** | I declined a "pass reason" field: if a feature needs data nobody will enter, it ships broken. |
| **Dark "control room" theme by default, plus a light theme.** | Used on a tablet, often at night. Both palettes were checked for color-blind safety with a validator, not by eye. |

## Screens

- **Today:** KPIs vs. last week, what arrived, a deal-flow calendar heatmap, deadlines, and the "waiting on" summary.
- **Outreach:** a Sankey of every inquiry's outcome, reply rate by outreach path, days to CIM, the waiting-on lists, and a searchable table.
- **Pipeline:** a kanban across all statuses. Column headers show count, total asking and how many are undisclosed. Filters for region, industry and earnings band.
- **Insights:** asking vs. earnings on log axes with constant-multiple guide lines, a US state map, industry mix and a multiple distribution.
- **Deal detail:** metrics with percentile ranks against every CIM, earnings trend, where the deal sits in the universe, broker card and outreach timeline.
- **Compare:** up to four deals side by side, with the best value per row highlighted. Bookmarkable via URL.

| Outreach | Pipeline | Insights |
|---|---|---|
| ![Outreach](docs/outreach.jpg) | ![Pipeline](docs/pipeline.jpg) | ![Insights](docs/insights.jpg) |

## How it works

```
Notion (2 databases) ──read-only API──► getSnapshot()  ─► server components ─► ECharts (client)
                                         cached 1h, ↻ to refresh
```

- **Next.js 16** (App Router, Cache Components, Partial Prerendering), **Tailwind 4**, **Apache ECharts** (one library for Sankey, calendar, scatter, map and bars, on canvas so it stays smooth on a tablet), and the Notion SDK.
- **One snapshot:** both databases are fetched once, normalized into typed `Deal` / `Inquiry` models, and cached in Vercel's remote cache for an hour. A refresh button expires the cache tag.
- **Security model** for the private deployment:
  - A password gate issues a signed, HttpOnly session cookie (HMAC, 90 days).
  - The proxy blocks unauthenticated requests, and every page *and* server action re-checks the session.
  - Pages prerender only an empty shell, so deal data never lands in build output or a CDN.
  - Noindex headers.
  - The Notion integration has read-only scope on just two databases.
- **Demo mode** (`DEMO_MODE=1`) swaps Notion for a seeded synthetic dataset and removes the login. That's what powers the public demo.

## Run it

```bash
npm install
npm run dev        # no env needed: runs on demo data
```

To point it at your own Notion databases, copy `.env.example` to `.env.local` and fill in the values.

## What I'd do next

- A broker leaderboard: response rate and time-to-CIM by firm.
- Listing a deal's Drive folder contents in the app, behind Google sign-in.
- Status-change history (Notion's API doesn't expose it), via a nightly snapshot.
