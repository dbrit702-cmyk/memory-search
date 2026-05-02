// Sanitizes and formats a raw user query for FTS5
// FTS5 reserved chars: " ( ) * : ^
export function parseQuery(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip characters that could break FTS5 syntax
  const sanitized = trimmed
    .replace(/[":^*()\[\]{}\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!sanitized) return null;

  // Split into tokens and double-quote each one
  const tokens = sanitized
    .split(' ')
    .filter((t) => t.length > 0)
    .map((t) => `"${t}"`);

  if (tokens.length === 0) return null;

  return tokens.join(' ');
}