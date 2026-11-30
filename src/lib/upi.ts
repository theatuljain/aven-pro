export const isUpiId = (value: string) => /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9.-]{1,}$/.test(value.trim());

/** A UPI UTR (bank reference number) has 12 digits. */
export const isUtr = (value: string) => /^\d{12}$/.test(value);

export interface ParsedUpiUri {
  upiId: string;
  payeeName: string;
  merchantCode: string;
  signed: boolean;
}

/** Extracts the UPI ID and optional merchant details from a decoded UPI QR string. */
export function parseUpiUri(raw: string): ParsedUpiUri | null {
  const text = raw.trim();
  const match = /^upi:\/\/pay\?(.+)$/i.exec(text);
  if (!match) return null;
  const params = new URLSearchParams(match[1]);
  const upiId = (params.get("pa") ?? "").trim();
  if (!isUpiId(upiId)) return null;
  const payeeName = (params.get("pn") ?? "").trim();
  const mc = (params.get("mc") ?? "").trim();
  return {
    upiId,
    payeeName,
    merchantCode: /^\d{4}$/.test(mc) ? mc : "",
    signed: params.has("sign"),
  };
}

/** Opens a UPI app with the receiver, amount and registration number filled in. */
export function upiLink({
  upiId,
  payeeName,
  amount,
  reference,
  merchantCode,
}: {
  upiId: string;
  payeeName: string;
  amount: number;
  reference: string;
  merchantCode?: string;
}) {
  const query = [
    `pa=${encodeURIComponent(upiId).replace("%40", "@")}`,
    `pn=${encodeURIComponent(payeeName)}`,
    ...(merchantCode && /^\d{4}$/.test(merchantCode) ? [`mc=${merchantCode}`] : []),
    `am=${amount.toFixed(2)}`,
    "cu=INR",
    `tn=${encodeURIComponent(reference)}`,
  ].join("&");
  return `upi://pay?${query}`;
}
