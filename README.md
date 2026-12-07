# ETA Control Room

**Live demo → [etademo.vercel.app](https://etademo.vercel.app)** (click **Try the demo**, no sign-up needed; all data is made up)

![Walkthrough of the demo](docs/walkthrough.gif)

[Watch the sharper HD version (MP4)](docs/walkthrough.mp4)

## In one sentence

A dashboard that turns two messy spreadsheets of sales leads into one screen showing what came in, what's stuck and what to do next. I built it for my own search to buy a small business.

## The context, in plain terms

Some people buy an existing small business and run it instead of starting one from scratch. This is called *Entrepreneurship Through Acquisition* (ETA). The search works like a sales funnel, run in reverse:

1. **Reach out.** Contact business brokers about hundreds of businesses listed for sale.
2. **Sign an NDA.** Brokers share details only after you sign a confidentiality agreement.
3. **Get the CIM.** The *Confidential Information Memorandum* is the business's information packet: what it does, revenue, profit and asking price.
4. **Screen.** Most deals get passed on quickly. A few move on to a non-binding offer (an *IOI* or *LOI*, i.e. letters of interest or intent) with hard deadlines.

My process already tracked all of this in two Notion databases (Notion is a spreadsheet-like workspace). One holds every outreach, the other every CIM received. Automation scripts and I keep them updated.

## The problem

The data existed, but answering simple questions took digging:

- *What came in today? What's waiting on me?*
- *Which outreach approach actually gets replies?*
- *Is this deal cheap or expensive compared with everything else I've seen?*

And brokers often **don't disclose key numbers** like price or profit, so naive charts were misleading.

## What I built

| Screen | Answers |
|---|---|
| **Today** | What arrived, this week vs. last, upcoming deadlines, what's stuck |
| **Outreach** | A funnel from outreach → reply → NDA → CIM, reply rate by approach, the "waiting on" lists |
| **Pipeline** | A board of every deal by status, with search and filters |
| **Insights** | Price vs. profit for every deal, a map, industry mix, typical valuations |
| **Deal page** | One deal's numbers, how it ranks against all the others, broker contact, timeline |
| **Compare** | Up to four deals side by side |

### Outreach funnel
Where every inquiry ended up: replied, NDA signed, CIM received, or dropped off.

![Outreach funnel](docs/outreach.jpg)

### Pipeline board
Every deal by stage, with asking price, earnings and multiple on each card.

![Pipeline board](docs/pipeline.jpg)

### Price vs. profit
Every deal on one chart. Dots near the bottom dashed line (2×) are the cheapest for what they earn.

![Price vs. profit](docs/insights.jpg)

## Product decisions (short version)

- **View-only.** Data is still edited in one place (Notion), so nothing goes out of sync.
- **Missing numbers are shown as "Undisclosed"**, not zero. Charts say how many deals they had to leave out.
- **Every number says where it comes from** ("CIMs" or "Outreach"). This was added after user feedback.
- **One "waiting on" list instead of a whole tracker.** It shows only what's stuck.
- **No new data entry.** I cut a feature that needed a field nobody would fill in.

The reasoning behind each is in the **[decision log](docs/DECISIONS.md)**. The original scope is in the **[one-page PRD](docs/PRD.md)**.

## Impact

- Replaces a daily check across two databases and a file drive with one screen. *[Placeholder: minutes saved per day]*
- Surfaced stuck items (unsigned NDAs, overdue CIMs) that were previously easy to miss.
- *[Placeholder: a decision it helped me make]*

## How I built it with AI

I acted as product manager and used an AI coding assistant (Claude Code) as the engineer. More in **[How I built this](docs/HOW-I-BUILT-THIS.md)**.

## Tech, briefly

TypeScript · Next.js (React) · Tailwind CSS · Apache ECharts · Notion API · hosted on Vercel. The private version sits behind a password because the real CIMs are confidential. This public copy runs on a generated sample dataset.

```bash
npm install && npm run dev   # runs locally on sample data, no setup needed
```

## What's next

See the **[roadmap issues](../../issues)**.
