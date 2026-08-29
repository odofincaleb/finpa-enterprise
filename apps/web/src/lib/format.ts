const nf = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export function fmt(amount: number): string {
  return `₦${nf.format(amount)}`;
}

export function fmtQty(n: number): string {
  return nf.format(n);
}
