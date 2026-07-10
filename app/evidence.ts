// Evidence-grade Exposure Data Integrity (EDI) primitives.
// Deterministic canonical serialisation + SHA-256 content hashing so any change
// to a record is detectable, and a Merkle-style evidence root that can be
// anchored to Hedera Consensus Service for tamper-evident, externally
// verifiable proof. All hashing runs in the browser via Web Crypto.

export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalize(obj[key])}`).join(",")}}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashRecord(record: unknown): Promise<string> {
  return sha256Hex(canonicalize(record));
}

// Order-independent evidence root: hash of the sorted, concatenated record
// hashes. Anchoring this single root proves the integrity of the whole set.
export async function evidenceRoot(hashes: string[]): Promise<string> {
  if (hashes.length === 0) return sha256Hex("");
  return sha256Hex(hashes.slice().sort().join(""));
}
