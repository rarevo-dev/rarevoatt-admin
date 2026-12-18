'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Empty, EmpLink } from '@/components/ui';

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const RED = 'var(--danger)';

/** Late time still missing, per employee and day of a month, with totals per person and per day. Final at 12 am. */
export function LateGrid({ ym, setYm, employeeIds, onDay }: { ym: string; setYm: (m: string) => void; employeeIds: Set<string>; onDay: (employeeId: string, date: string) => void }) {
  const { data, loading } = useApi<any>(`/attendance/late-month?month=${ym}`, [ym]);
  const [y, m] = ym.split('-').map(Number), today = todayIST();
  const days = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`; return { k, d: i + 1, dow: new Date(k + 'T00:00:00Z').getUTCDay() }; });
  const step = (n: number) => setYm(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  const rows = (data?.employees || []).filter((e: any) => employeeIds.has(e.id)).map((e: any) => ({ ...e, late: new Map<string, any>(e.days.filter((d: any) => d.remaining > 0).map((d: any) => [d.date.slice(0, 10), d])) }));
  const perDay = days.map(x => { const l = rows.map((r: any) => r.late.get(x.k)?.remaining || 0).filter((n: number) => n > 0); return { count: l.length, mins: l.reduce((a: number, b: number) => a + b, 0) }; });
  const total = perDay.reduce((a, d) => ({ count: a.count + d.count, mins: a.mins + d.mins }), { count: 0, mins: 0 });
  const cell = { padding: '4px 2px', textAlign: 'center' as const }, first = { position: 'sticky' as const, left: 0, background: 'var(--card, #fff)' };
  return <>
    <div className="filters"><div className="row"><button className="icon-btn" title="Previous month" onClick={() => step(-1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 150, textAlign: 'center' }}>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button className="icon-btn" title="Next month" onClick={() => step(1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setYm(today.slice(0, 7))}>This month</button></div></div>
    <div className="table-wrap"><table style={{ fontSize: 11 }}>
      <thead><tr><th style={{ minWidth: 170, ...first }}>Employee</th>{days.map(x => <th key={x.k} style={{ ...cell, minWidth: 28, ...(x.k === today ? { color: 'var(--primary-dark)', background: 'var(--primary-light)' } : {}) }}>{x.d}<div className="muted" style={{ fontWeight: 400, fontSize: 9 }}>{'SMTWTFS'[x.dow]}</div></th>)}<th>Late days</th><th>Total late</th></tr></thead>
      <tbody>{loading && !data ? <tr><td colSpan={days.length + 3}><div className="sk" /></td></tr> : rows.length ? <>
        {rows.map((r: any) => <tr key={r.id}><td style={first}><EmpLink id={r.id} name={r.name} /> <span className="muted">{r.employeeCode}</span></td>
          {days.map(x => { const d = r.late.get(x.k); return <td key={x.k} style={{ ...cell, cursor: 'pointer' }} onClick={() => onDay(r.id, x.k)} title={d ? `${x.k} · late ${fmtMin(d.remaining)} · worked ${fmtMin(d.workMinutes)} · ${fmtTime(d.checkIn)} – ${fmtTime(d.checkOut)}` : x.k}>{d ? <b style={{ color: RED }}>{hm(d.remaining)}</b> : <span className="muted">·</span>}</td>; })}
          <td><b>{r.late.size}</b></td><td style={r.late.size ? { color: RED, fontWeight: 600 } : undefined}>{fmtMin([...r.late.values()].reduce((a: number, d: any) => a + d.remaining, 0))}</td></tr>)}
        <tr style={{ background: 'var(--bg)', fontWeight: 600 }}><td style={{ ...first, background: 'var(--bg)' }}>Employees late</td>{perDay.map((d, i) => <td key={i} style={cell}>{d.count || <span className="muted">·</span>}</td>)}<td>{total.count}</td><td /></tr>
        <tr style={{ background: 'var(--bg)', fontWeight: 600 }}><td style={{ ...first, background: 'var(--bg)' }}>Total late time</td>{perDay.map((d, i) => <td key={i} style={cell}>{d.mins ? hm(d.mins) : <span className="muted">·</span>}</td>)}<td /><td style={{ color: total.mins ? RED : undefined }}>{fmtMin(total.mins)}</td></tr>
      </> : <tr><td colSpan={days.length + 3}><Empty text="No employees match these filters" /></td></tr>}</tbody></table></div>
    <p className="small muted" style={{ marginTop: 6 }}><b style={{ color: RED }}>1:20</b> = 1 hour 20 minutes late. Each day becomes final just after 12 am; until then today can still change. Days with the full hours worked are not late. Click a day to open that employee&apos;s calendar.</p>
  </>;
}
