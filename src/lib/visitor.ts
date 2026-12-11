/** The cookie that holds a visitor's random, anonymous id. */
export const VISITOR_COOKIE = "visitor";

/** How long the visitor cookie lasts: one year, in seconds. */
export const VISITOR_MAX_AGE = 60 * 60 * 24 * 365;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Whether a cookie value is a visitor id we issued (a random UUID). */
export function isVisitorId(value: string | undefined): value is string {
  return value !== undefined && UUID.test(value);
}
