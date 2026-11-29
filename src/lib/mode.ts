/**
 * Public demo mode: no login, synthetic data, no Notion connection.
 * Set DEMO_MODE=1 on a deployment to turn it on. Never set it next to a real NOTION_TOKEN.
 */
export const DEMO = process.env.DEMO_MODE === "1";
