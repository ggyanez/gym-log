// Server-side only (imported by API routes). Checks for the two secrets:
// APP_PASSWORD (typed once in the app, then sent with every API call) and
// EXPORT_TOKEN (read-only, for /api/export — scripts and scheduled
// summaries). Separate so a leaked export URL can't edit or delete anything.

export function isValidPassword(input: unknown): boolean {
  return matches(input, process.env.APP_PASSWORD);
}

export function isValidExportToken(input: unknown): boolean {
  return matches(input, process.env.EXPORT_TOKEN);
}

function matches(input: unknown, secret: string | undefined): boolean {
  if (!secret || typeof input !== "string" || !input) return false;
  return safeEqual(input, secret);
}

// Constant-time comparison, so response timing doesn't leak how many
// leading characters matched.
function safeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < bBytes.length; i++) {
    diff |= (aBytes[i] ?? 0) ^ bBytes[i];
  }
  return diff === 0;
}
