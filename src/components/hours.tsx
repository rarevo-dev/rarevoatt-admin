'use client';
import { useState } from 'react';
import { useApi } from '@/lib/hooks';
import { minH } from '@/lib/api';

const PERIODS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']] as const;
const iso = (d: Date) => new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** An employee's hours: day / week / month / year, totals, office time, averages and a bar per day (per month). */
export function HoursPanel({ employeeId }: { employeeId: string }) {
  const [period, setPeriod] = useState<string>('week');
  const [ref, setRef] = useState(new Date());
  const { data: d } = useApi<any>(`/attendance/hours/${employeeId}?period=${period}&date=${iso(ref)}`, [period, ref]);
  const move = (n: number) => { const r = new Date(ref); if (period === 'day') r.setDate(r.getDate() + n); else if (period === 'week') r.setDate(r.getDate() + 7 * n); else if (period === 'month') { r.setDate(1); r.setMonth(r.getMonth() + n); } else r.setFullYear(r.getFullYear() + n); setRef(r); };
  const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', ...o });
  const title = !d ? '…' : period === 'day' ? fmt(d.from, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : period === 'week' ? `${fmt(d.from, { day: 'numeric', month: 'short' })} – ${fmt(d.to, { day: 'numeric', month: 'short' })}` : period === 'month' ? fmt(d.from, { month: 'long', year: 'numeric' }) : d.from.slice(0, 4);
  const top = Math.max(1, ...(d?.buckets || []).map((b: any) => b.office));
  return <div>
    <div className="card-head" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}><h3>Hours worked</h3>
      <div className="row" style={{ gap: 4 }}>
        <div className="tabs">{PERIODS.map(([k, l]) => <button key={k} className={period === k ? 'on' : ''} onClick={() => { setPeriod(k); setRef(new Date()); }}>{l}</button>)}</div>
        <button className="btn sm" onClick={() => move(-1)}>‹</button><b className="small" style={{ minWidth: 130, textAlign: 'center' }}>{title}</b><button className="btn sm" onClick={() => move(1)}>›</button>
      </div></div>
    {d && <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', marginBottom: 12 }}>
        {([['Total worked', minH(d.totalWork), 'var(--primary-dark)'], ['Total office time', minH(d.totalOffice)], ['Average worked / day', minH(d.avgWork)], ['Average office / day', minH(d.avgOffice)], ['Days worked', d.days], ['Late days', d.lateDays, d.lateDays ? 'var(--warning, #E6A23C)' : undefined], ['Over full day', minH(d.overtime)], ['Breaks', minH(d.breaks)]] as [string, any, string?][]).map(([l, v, c]) =>
          <div key={l} className="card stat" style={{ padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 16, color: c }}>{v}</span></div>)}
      </div>
      {period !== 'day' && <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 150, padding: '0 2px' }}>
        {d.buckets.map((b: any) => <div key={b.key} title={`${b.label}: worked ${minH(b.work)}, in office ${minH(b.office)}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
          {period !== 'month' && b.work > 0 && <span style={{ fontSize: 10 }} className="muted">{(b.work / 60).toFixed(1)}h</span>}
          <div style={{ width: '80%', height: `${(b.office / top) * 110}px`, background: 'var(--primary-light, #E9F5EE)', borderRadius: 3, display: 'flex', alignItems: 'flex-end' }}>
            <div style={{ width: '100%', height: `${b.office ? (b.work / b.office) * 100 : 0}%`, background: 'var(--primary, #16845B)', borderRadius: 3 }} /></div>
          <span style={{ fontSize: period === 'month' ? 9 : 11 }} className="muted">{b.label}</span></div>)}
      </div>}
      {period !== 'day' && <p className="small muted" style={{ marginTop: 6 }}>Dark = worked, light = total time in the office (check-in to check-out).</p>}
    </>}
  </div>;
}
