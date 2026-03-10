export function parsePrice(text: string): number {
  const digits = text.replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

export function parseMileage(text: string): number {
  const digits = text.replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

export function formatPrice(n: number): string {
  return n ? `£${n.toLocaleString("en-GB")}` : "—";
}

export function formatMileage(n: number): string {
  return n ? `${n.toLocaleString("en-GB")} mi` : "—";
}

export function extractYear(text: string): string {
  const m = text.match(/\b(19|20)\d{2}\b/);
  return m ? m[0] : "";
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
