# Decision log

Short records of the product calls behind v1: what was decided, what else was considered, and why.

---

### 1. View-only, with Notion as the single source of truth
- **Considered:** letting users edit deals in the dashboard.
- **Decided:** read-only.
- **Why:** automation scripts and manual edits already write to Notion. A second place to edit would create sync conflicts and double entry for very little gain.

### 2. "Undisclosed" is a real state, not an error
- **Considered:** hiding deals with missing numbers, or treating blanks as zero.
- **Decided:** show an "Undisclosed" chip. Charts leave those deals out and say how many.
- **Why:** sellers often withhold price or profit, and that's normal. Zeros would skew averages, and hiding deals would make the dataset look complete when it isn't.

### 3. Label every number with its source
- **Trigger:** user feedback: *"Is this median multiple from the deals I received, or from everything I reached out to?"*
- **Decided:** a small **CIMs** / **Outreach** tag on every metric and chart.
- **Why:** there are two different populations (outreach covers every listing contacted; CIMs are the smaller subset that got that far), and mixing them silently leads to wrong conclusions.

### 4. A "waiting on" panel instead of a separate tracker screen
- **Considered:** a full NDA→CIM tracking screen with aging charts.
- **Decided:** one panel listing only what's stuck: NDAs to sign, and CIMs overdue by 7+ days, oldest first.
- **Why:** the daily need is "what needs a nudge?", not analytics. A smaller surface gets used.

### 5. The board shows every status, with collapsible columns
- **Considered:** showing only active deals and putting passed deals in a table.
- **Decided:** all statuses; any column can be collapsed. (This was the user's call, made against my initial recommendation.)
- **Why:** seeing the large "Passed" column makes the screening rate tangible, and collapsing keeps focus.

### 6. No new data fields
- **Considered:** a "pass reason" field to analyze why deals are rejected.
- **Decided:** cut.
- **Why:** it needed backfilling hundreds of rows and ongoing discipline. A feature that depends on data nobody enters ships broken.

### 7. Dark and light themes, tablet-first
- **Decided:** dark "control room" theme by default, light theme as a toggle, layouts sized for a tablet.
- **Why:** the main use is an evening check on a tablet. The chart colors were checked with a color-blindness validator rather than by eye.

### 8. Refresh hourly plus on demand, not nightly
- **Considered:** a nightly export job.
- **Decided:** pull live from Notion, cached for an hour, with a refresh button.
- **Why:** fresher data with less infrastructure, at no cost on the free hosting tier.

### 9. A separate public demo
- **Decided:** a scrubbed copy of the code with generated sample data, deployed separately with no login.
- **Why:** the real data is confidential. Showing the product shouldn't put that at risk.
