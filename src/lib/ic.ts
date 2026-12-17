import { createHmac } from "node:crypto";

/**
 * Helpers for Malaysian IC numbers (MyKad / MyKid).
 *
 * IC numbers are never stored in plain text. We keep:
 *  - an HMAC-SHA256 hash keyed with a secret pepper (IC_PEPPER env var) for matching, and
 *  - the last 4 digits for masked display.
 *
 * Server-only: never import this module from client components.
 */

/** Strip dashes and spaces. Returns null unless exactly 12 digits remain. */
export function normalizeIc(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  return /^\d{12}$/.test(digits) ? digits : null;
}

function readPepper(pepper?: string): string {
  const value = pepper ?? process.env.IC_PEPPER;
  if (!value || value.length < 32) {
    throw new Error("IC_PEPPER is missing or shorter than 32 characters");
  }
  return value;
}

/** HMAC-SHA256 hex digest of a normalized IC number. */
export function hashIc(normalizedIc: string, pepper?: string): string {
  if (!/^\d{12}$/.test(normalizedIc)) {
    throw new Error("hashIc expects a normalized 12-digit IC number");
  }
  return createHmac("sha256", readPepper(pepper)).update(normalizedIc).digest("hex");
}

export function icLast4(normalizedIc: string): string {
  return normalizedIc.slice(-4);
}

/** Masked form for display, e.g. "********5021". */
export function maskIc(last4: string): string {
  return `********${last4}`;
}
