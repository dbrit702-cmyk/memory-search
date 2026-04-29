export function parseQuery(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;

  // Remove FTS5 reserved characters that would cause query errors
  const sanitized = trimmed
    .replace(/["\(\)\[\]\{\}\^\*\?\!\#\&\|\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (sanitized.length === 0) return null;

  // Double-quote each token so FTS5 treats them as exact phrases
  const tokens = sanitized
    .split(' ')
    .filter(t => t.length > 0)
    .map(t => '"' + t + '"');

  if (tokens.length === 0) return null;

  return tokens.join(' ');
}