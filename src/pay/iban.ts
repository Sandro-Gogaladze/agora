// Georgian account numbers (IBAN): "GE" + 2 check digits + 2-letter bank code + 16 digits = 22 characters.
// Check digits follow ISO 13616 (mod 97), so test accounts pass the same validation as real ones.

const mod97 = (digits: string) => { let r = 0; for (const ch of digits) r = (r * 10 + Number(ch)) % 97; return r; };
const toDigits = (s: string) => s.toUpperCase().replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
const compact = (s: string) => s.replace(/\s+/g, "").toUpperCase();

export function isValidIban(iban: string): boolean {
  const s = compact(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  if (s.startsWith("GE") && !/^GE\d{2}[A-Z]{2}\d{16}$/.test(s)) return false;
  return mod97(toDigits(s.slice(4) + s.slice(0, 4))) === 1;
}

/** A Georgian IBAN for a bank code and account number, with correct check digits. */
export function georgianIban(bankCode: string, account: string): string {
  const bban = bankCode.toUpperCase() + account.replace(/\D/g, "").padStart(16, "0").slice(-16);
  const check = 98 - mod97(toDigits(bban + "GE00"));
  return "GE" + String(check).padStart(2, "0") + bban;
}

/** "GE29NB0000000101904917" → "GE29 NB00 0000 0101 9049 17" */
export const formatIban = (iban: string) => compact(iban).replace(/(.{4})/g, "$1 ").trim();
export const normalIban = compact;
