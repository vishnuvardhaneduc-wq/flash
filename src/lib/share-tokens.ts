import crypto from "crypto"

/**
 * Generates a 256-bit cryptographically random URL-safe share token.
 */
export function generateShareToken(): string {
  return crypto.randomBytes(32).toString("base64url")
}

/**
 * Computes a deterministic SHA-256 hex digest of a raw share token.
 * Only the hash is stored in Redis/DB — raw tokens are never persisted.
 */
export function hashShareToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}
