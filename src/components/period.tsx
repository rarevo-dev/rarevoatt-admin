'use client';
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const thisMonth = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 7);
export const periodName = (p: string) => (p.length === 4 ? p : `${M[+p.slice(5) - 1]} ${p.slice(0, 4)}`);

/** Month or year: "2026-12" or "2026". */
export function PeriodPicker({ value, onChange }: { value: string; onChange: (p: string) => void }) {
  const y = value.slice(0, 4), m = value.slice(5), now = +thisMonth().slice(0, 4), years = Array.from({ length: Math.max(1, now - 2026 + 1) }, (_, i) => now - i);
  return <>
    <select className="input" value={m ? 'month' : 'year'} onChange={e => onChange(e.target.value === 'year' ? y : y === thisMonth().slice(0, 4) ? thisMonth() : `${y}-01`)}><option value="month">Monthly</option><option value="year">Yearly</option></select>
    {m && <select className="input" value={m} onChange={e => onChange(`${y}-${e.target.value}`)}>{M.map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}</select>}
    <select className="input" value={y} onChange={e => onChange(e.target.value + (m ? `-${m}` : ''))}>{years.map(x => <option key={x}>{x}</option>)}</select>
  </>;
}
