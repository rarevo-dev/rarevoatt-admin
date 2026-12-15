'use client';
import { Fragment, useState } from 'react';
import { useApi } from '@/lib/hooks';

const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short' });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Every day of a request (chosen dates, or the from–to range of older requests). */
export function reqDays(r: any): string[] {
  if (r.dates?.length) return r.dates;
  const out: string[] = []; for (let t = +new Date(r.fromDate); t <= +new Date(r.toDate); t += 864e5) out.push(new Date(t).toISOString()); return out;
}

export function DayChips({ r }: { r: any }) {
  const lop = new Set((r.lopDates || []).map((d: string) => d.slice(0, 10)));
  return <div className="chips">{reqDays(r).map(d => <span key={d} className={`chip${lop.has(d.slice(0, 10)) ? ' lop' : ''}`} title={lop.has(d.slice(0, 10)) ? 'Loss of pay' : 'Paid leave'}>{day(d)}</span>)}</div>;
}

/** Yearly leave overview of one employee: per type yearly / used / left this month / loss of pay, and the month-by-month build-up. */
export function LeaveOverview({ employeeId }: { employeeId: string }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, loading } = useApi<any>(`/leave/summary/${employeeId}?year=${year}`, [year]);
  const [open, setOpen] = useState<string | null>(null);
  return <div>
    <div className="card-head" style={{ marginBottom: 8 }}><h3>Leave {year}</h3>
      <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setYear(y => y - 1)}>‹</button><button className="btn sm" onClick={() => setYear(y => y + 1)}>›</button></div></div>
    {loading && !data ? <div className="sk" /> : data && <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', marginBottom: 10 }}>
        {[['Yearly leave', data.totalYearly], ['Used', data.totalUsed], ['Loss of pay', data.totalLop], ['Absent days', data.absentDays], ['Holidays', data.holidays], ['Waiting requests', data.pendingRequests]].map(([l, v]) =>
          <div key={l as string} className="card stat" style={{ padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 18, color: l === 'Loss of pay' && +v > 0 ? 'var(--danger)' : undefined }}>{v}</span></div>)}
      </div>
      {data.absentDays > 0 && <p className="small muted" style={{ marginBottom: 8 }}>Absent days: {data.absentUsedLeave} used a leave, {data.absentLop} loss of pay.</p>}
      <div className="table-wrap"><table><thead><tr><th>Leave type</th><th>Yearly</th><th>Per month</th><th>Used</th><th>Left this month</th><th>Left this year</th><th>LOP</th><th></th></tr></thead>
        <tbody>{data.types.map((t: any) => <Fragment key={t.id}>
          <tr><td style={{ fontWeight: 500 }}>{t.name}{t.forAbsence && <span className="small muted"> (absent days)</span>}</td><td>{t.yearly}</td><td>{t.monthly}{t.monthlyLimit != null ? ` (max ${t.monthlyLimit})` : ''}</td><td>{t.used}</td><td><b>{t.remainingThisMonth}</b></td><td>{t.remainingYear}</td><td className={t.lop ? 'lop' : ''}>{t.lop || '–'}</td>
            <td><button className="btn sm" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? 'Hide months' : 'Months'}</button></td></tr>
          {open === t.id && <tr><td colSpan={8} style={{ background: 'var(--bg)' }}>
            <table style={{ width: '100%' }}><thead><tr><th>Month</th><th>New</th><th>Carried in</th><th>Usable</th><th>Used</th><th>LOP</th><th>Left</th><th>Carried out</th></tr></thead>
              <tbody>{t.months.map((m: any) => <tr key={m.month}><td>{MONTHS[m.month - 1]}</td><td>{m.accrued}</td><td>{m.carriedIn}</td><td>{m.usable}</td><td>{m.used}</td><td className={m.lop ? 'lop' : ''}>{m.lop || '–'}</td><td>{m.remaining}</td><td>{m.carriedOut}</td></tr>)}</tbody></table>
          </td></tr>}
        </Fragment>)}</tbody></table></div>
    </>}
  </div>;
}
