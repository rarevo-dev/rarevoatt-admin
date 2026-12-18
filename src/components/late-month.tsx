'use client';
import { Fragment, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { EmpLink, SkeletonRows } from '@/components/ui';

const red = (n: number) => (n ? { color: 'var(--danger)', fontWeight: 600 } : undefined);

/** Every employee's late time in a month: total, made up by staying on, still remaining. A row opens its late days. */
export function LateMonth() {
  const [month, setMonth] = useState(() => new Date(Date.now() + 330 * 6e4).toISOString().slice(0, 7)); // India time
  const [open, setOpen] = useState<string | null>(null);
  const { data, loading } = useApi<any>(`/attendance/late-month?month=${month}`, [month]);
  const move = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)); setOpen(null); };
  if (!data && !loading) return null;
  const rows = [...(data?.employees || [])].sort((a: any, b: any) => b.remaining - a.remaining || b.late - a.late);
  const sum = (k: string) => rows.reduce((t: number, r: any) => t + r[k], 0);
  return <div className="card" style={{ marginBottom: 12 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Late hours this month</h2><p className="small muted">Extra time after the shift (until 12 am) first fills the late time. At 12 am, a day below the full hours becomes late by the missing time. Days that reached the full hours count as Present and are not listed. Click a row to see each day.</p></div>
      <div className="row"><button className="icon-btn" title="Previous month" onClick={() => move(-1)}><ChevronLeft size={16} /></button><b className="small" style={{ minWidth: 110, textAlign: 'center' }}>{new Date(month + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button className="icon-btn" title="Next month" onClick={() => move(1)}><ChevronRight size={16} /></button></div></div>
    <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}><table><thead><tr><th>Employee</th><th>Late days</th><th>Total late</th><th>Made up</th><th>Remaining</th><th></th></tr></thead><tbody>
      {loading && !data ? <SkeletonRows cols={6} rows={4} /> : rows.length ? rows.map((r: any) => <Fragment key={r.id}>
        <tr onClick={() => r.lateDays && setOpen(o => (o === r.id ? null : r.id))} style={{ cursor: r.lateDays ? 'pointer' : undefined }}><td><EmpLink id={r.id} name={r.name} /> <span className="small muted">{r.employeeCode}</span></td><td>{r.lateDays || '–'}</td><td>{fmtMin(r.late)}</td><td>{fmtMin(r.madeUp)}</td><td style={red(r.remaining)}>{fmtMin(r.remaining)}</td><td>{r.lateDays > 0 && <ChevronDown size={15} style={{ transform: open === r.id ? 'rotate(180deg)' : undefined }} />}</td></tr>
        {open === r.id && r.days.map((d: any) => <tr key={d.date} style={{ background: 'var(--bg)' }}><td className="small" style={{ paddingLeft: 24 }}>{fmtDate(d.date)}</td><td className="small">{fmtTime(d.checkIn)} – {fmtTime(d.checkOut)}</td><td className="small">{fmtMin(d.late)}</td><td className="small">{fmtMin(d.madeUp)}</td><td className="small" style={red(d.remaining)}>{d.remaining ? fmtMin(d.remaining) : 'Full day'}</td><td /></tr>)}
      </Fragment>) : <tr><td colSpan={6} className="muted">No employees</td></tr>}
      {rows.length > 0 && <tr style={{ fontWeight: 600 }}><td>Total</td><td>{sum('lateDays') || '–'}</td><td>{fmtMin(sum('late'))}</td><td>{fmtMin(sum('madeUp'))}</td><td>{fmtMin(sum('remaining'))}</td><td /></tr>}
    </tbody></table></div>
  </div>;
}
