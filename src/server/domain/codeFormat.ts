export function formatLoanCode(year: string, seq: number): string {
  return `PM-${year}-${String(seq).padStart(4, '0')}`;
}

export function formatBarcode(seq: number): string {
  return `TLU-BK-${String(seq).padStart(3, '0')}`;
}

export function formatReaderCode(seq: number): string {
  return `BD-${String(seq).padStart(4, '0')}`;
}
