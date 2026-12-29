'use client';
import { useState } from 'react';
import { useApi } from '@/lib/hooks';
import { minH } from '@/lib/api';
import { tone } from '@/components/ui';

const PERIODS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']] as const;
const hm = (m: number) => (!m ? '0h' : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`);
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
    <div className="card-head" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8, minWidth: 0 }}><h3>Hours worked</h3>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <div className="tabs">{PERIODS.map(([k, l]) => <button key={k} className={period === k ? 'on' : ''} onClick={() => { setPeriod(k); setRef(new Date()); }}>{l}</button>)}</div>
        <button className="btn sm" onClick={() => move(-1)}>‹</button><b className="small" style={{ minWidth: 130, textAlign: 'center' }}>{title}</b><button className="btn sm" onClick={() => move(1)}>›</button>
      </div></div>
    {d && <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))', marginBottom: 12 }}>
        {([['Total worked', d.totalWork, 'var(--primary-dark)'], ['Total office time', d.totalOffice], ['Average worked / day', d.avgWork], ['Average office / day', d.avgOffice], ['Days worked', d.days, undefined, true], ['Late days', d.lateDays, d.lateDays ? '#B45309' : undefined, true], ['Total late', d.lateMinutes], ['Late made up', d.lateMadeUp], ['Late remaining', d.lateRemaining, d.lateRemaining ? '#B45309' : undefined], ['Over full day', d.overtime], ['Breaks', d.breaks]] as [string, number, string?, boolean?][]).map(([l, v, c, count]) =>
          <div key={l} className="card stat tint" style={{ ...tone(l), padding: 10, gap: 2, minWidth: 0 }}><span className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</span>
            <span className="v" style={{ fontSize: 18, color: c, whiteSpace: 'nowrap' }}>{count ? v : hm(v)}</span>
            <span className="small muted" style={{ whiteSpace: 'nowrap' }}>{count ? (l === 'Days worked' ? 'days' : 'days late') : v ? `${v} min` : ' '}</span></div>)}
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
