export function formatTokenNumber(prefix: string, seq: number): string {
  const cleanPrefix = prefix.trim().toUpperCase();
  const paddedSeq = String(seq).padStart(3, "0");
  return `${cleanPrefix}-${paddedSeq}`;
}

export function formatVisitNumber(seq: number): string {
  const padded = String(seq).padStart(6, "0");
  return `V-${padded}`;
}
