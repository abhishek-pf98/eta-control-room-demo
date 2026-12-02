import type { BuyBox } from "./match";

/** Buy box shown and used for scoring on the demo account. */
export const DEMO_BUY_BOX: BuyBox = {
  industries: ["Home services", "B2B services", "Manufacturing", "Construction"],
  states: ["TX", "FL", "NC", "GA", "TN"],
  min_earnings: 500000,
  max_earnings: 3000000,
  min_price: null,
  max_price: null,
  max_multiple: 4.5,
  min_margin: 0.15,
  exclude_keywords: ["franchise", "liquor"],
};
