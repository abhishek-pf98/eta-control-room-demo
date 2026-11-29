# How I built this with AI

I played product manager. An AI coding assistant (Claude Code) did the engineering. The split:

| I did | The AI did |
|---|---|
| Defined the problem, user and scope ([PRD](PRD.md)) | Proposed an architecture and pushed back on scope |
| Picked visual direction from Dribbble and Mobbin references | Turned the references into a design system and charts |
| Made the product calls ([decision log](DECISIONS.md)) | Wrote the code and deployment setup, and checked each screen in a browser |
| Reviewed design checkpoints and gave feedback | Iterated on that feedback (e.g. adding source labels) |
| Owned privacy decisions (what's public vs. private) | Scrubbed the public copy and verified nothing leaked |

## How the work flowed

1. **Brainstorm before building.** We agreed on screens, layout and architecture first. Several of my early ideas were reshaped by what the real data showed (e.g. most deals are "Passed", so the board design changed).
2. **Clarifying questions on the forks.** Auth method, board layout, visual style: each was a quick multiple-choice decision instead of a long spec.
3. **Build in slices with checkpoints.** Shell → data → Today page → checkpoint → board → deal page → checkpoint → remaining pages.
4. **Fake data first, real data last.** The UI was built on a realistic generated dataset, then switched to real data once access was set up.
5. **Feedback loop.** After seeing it live, I asked for clearer data sources. Every metric now carries a source tag.

## What I learned

- **Ambiguity is the PM's job.** The AI moved fastest when the decision was clear. Most of my value was choosing, cutting and saying "not now."
- **Real data changes the design.** Several plans looked fine on paper and broke on real data (missing numbers, free-text locations).
- **Privacy is a product requirement**, not an afterthought. It shaped auth, caching and the decision to ship a separate public demo.
