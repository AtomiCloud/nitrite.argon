/**
 * Marketing claims that BunnyBooker made and that SnatcherSeal cannot back up
 * yet. They stay OFF (nothing renders) until the owner confirms each one is
 * true for SnatcherSeal.
 *
 * TODO(owner): decide per item, then flip the flag / fill the value:
 *  - moneyBack:   "Money Back Guarantee" card (catalog `landing.whyChoose.moneyBack`).
 *                 /policy already promises credit refunds for unsecured tickets;
 *                 only enable if you want it as a headline guarantee.
 *  - successRate: "99% of our bookings are successful" card + FAQ "success rate"
 *                 answer. Needs a real, measured number (set `successRatePercent`).
 *  - alwaysOn:    "24/7 Available" card.
 *  - reviews:     customer reviews. argon showed BunnyBooker's Carousell reviews;
 *                 add real SnatcherSeal reviews here (name, text, ISO date).
 */
export const landingClaims: {
  moneyBack: boolean;
  successRate: boolean;
  /** Real measured percentage, e.g. 97. Must be set together with `successRate`. */
  successRatePercent: number | null;
  alwaysOn: boolean;
  reviews: { name: string; text: string; date: string }[];
} = {
  moneyBack: false,
  successRate: false,
  successRatePercent: null,
  alwaysOn: false,
  reviews: [],
};
