/**
 * The `RESOLUTION_MATCH` key: lowercase, strip punctuation, collapse whitespace,
 * trim. Used both to look a food up in the cache and to store it.
 */
export function normaliseName(raw: string): string {
  return raw
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
