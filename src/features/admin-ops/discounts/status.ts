// Port of argon routes/discounts/status.ts. The bits-ui `Selected` labels are
// gone: labels come from the i18n catalog (status.discountType.* etc.).

export const DISCOUNT_TYPES = ['Percentage', 'Flat'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

/** Keyed by the `disabled` query value: 'true' = Disabled, 'false' = Enabled. */
export const DISCOUNT_STATUSES = ['true', 'false'] as const;
export type DiscountStatusValue = (typeof DISCOUNT_STATUSES)[number];

export const DISCOUNT_MATCH_MODES = ['All', 'Any', 'None'] as const;
export type DiscountMatchMode = (typeof DISCOUNT_MATCH_MODES)[number];

export const DISCOUNT_MATCH_TYPES = ['UserId', 'Role'] as const;
export type DiscountMatchType = (typeof DISCOUNT_MATCH_TYPES)[number];
