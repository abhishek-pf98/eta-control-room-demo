# PRD: ETA Control Room (v1)

*One page. Written before building; lightly updated after launch.*

## Problem

A small-business acquisition search generates a lot of activity: hundreds of broker outreaches, NDAs, information packets (CIMs) and a few time-sensitive offers. It's all tracked in two Notion databases, but seeing the state of the search means opening several tables and folders. Key questions take minutes to answer, and stuck items get missed.

## User

One searcher (me), checking in daily, often on a tablet in the evening. Secondary: an advisor or partner who might be shown the dashboard.

## Goals

1. See the whole search at a glance: what arrived, what's active, what's due.
2. See the outreach funnel and where it leaks.
3. Judge a deal quickly against everything seen so far.
4. Never mislead: missing numbers must be visible, not hidden or shown as zero.

## Non-goals (v1)

- Editing data. Notion stays the system of record.
- Moving the existing automation to the cloud.
- Adding new fields that would need backfilling.
- Multi-user accounts.

## Requirements

| # | Requirement | Priority |
|---|---|---|
| R1 | Today view: weekly KPIs, new arrivals, deadlines, "waiting on" summary | Must |
| R2 | Outreach funnel with conversion by outreach approach | Must |
| R3 | Pipeline board covering every status | Must |
| R4 | Deal page with key numbers and how they rank against all deals | Must |
| R5 | Compare up to 4 deals | Should |
| R6 | Insights: price vs. profit, geography, industries | Should |
| R7 | Works well on a tablet; installable like an app | Must |
| R8 | Private: password-protected; confidential data never public | Must |
| R9 | Broker leaderboard | Later |

## Success metrics

- Daily check takes under 2 minutes, down from *[placeholder]*.
- Zero missed deadlines on active deals.
- Stuck items (unsigned NDAs, overdue CIMs) reviewed weekly.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Confidential data leaks | Password gate, data pulled per request, public demo uses fake data |
| Misleading charts from missing numbers | "Undisclosed" state; charts report what they excluded |
| Dashboard nobody opens | Tablet-first, installable, opens on what changed today |
