/**
 * utils/helpers.ts
 * Small, pure helper functions used across the app.
 */

/**
 * Format a number as USD currency.
 * e.g. 42.5 → "$42.50"
 */
export function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

/**
 * Format an ISO-8601 date string into a human-friendly form.
 * e.g. "2026-03-15T10:30:00Z" → "Mar 15, 2026"
 */
export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
