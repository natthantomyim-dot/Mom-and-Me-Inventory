export const thb = (n: number) =>
  new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 0 }).format(n || 0);

export const num = (n: number) =>
  new Intl.NumberFormat("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0);

export const fmtDate = (d: string | Date) =>
  new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(new Date(d));

export const fmtDateTime = (d: string | Date) =>
  new Intl.DateTimeFormat("th-TH", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));

export const genDocNo = (prefix: string) => {
  const d = new Date();
  const y = d.getFullYear().toString().slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}${y}${m}${day}-${rand}`;
};
