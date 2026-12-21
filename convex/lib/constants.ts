export const CATEGORIES = [
  "power tools",
  "hand tools",
  "garden",
  "kitchen",
  "camping",
  "cleaning",
  "sports",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CONDITIONS = ["new", "like new", "good", "fair", "worn"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const LOAN_STATUSES = ["requested", "approved", "declined", "cancelled", "returned"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const LIMITS = {
  toolName: 80,
  description: 500,
  maxOpenRequestsPerUser: 10,
  maxLoanDays: 30,
  maxListingsPerUser: 50,
} as const;

/** Clock skew tolerated on signed n8n <-> Convex requests. */
export const SIGNATURE_TOLERANCE_SECONDS = 300;
/** Outbound webhook delivery attempts before an event is marked failed. */
export const MAX_DELIVERY_ATTEMPTS = 5;
