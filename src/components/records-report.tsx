'use client';
import { useState } from 'react';
import { fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, EmpLink, SkeletonRows, tone } from '@/components/ui';
import { DayParts } from '@/components/day-parts';
import { NOW } from '@/components/now-status';
import { VisitLines } from '@/components/visit-decide';
import { partLabel } from '@/components/leave';
import { PeriodPicker, periodName, thisMonth } from '@/components/period';

const h = (m: number) => (m ? fmtMin(m) : '0h');
const red = (n: number) => (n ? { color: 'var(--danger)', fontWeight: 600 } : undefined);
const n1 = (n: number) => (Number.isInteger(n) ? n : n.toFixed(1));

const FILTERS: [string, string][] = [['PRESENT', 'Present'], ['LATE', 'Late'], ['HALF_DAY', 'Half day'], ['ABSENT', 'Absent'], ['LEAVE', 'Leave'], ['WFH', 'Work from home'], ['WORKING', 'Working now'], ['HOLIDAY', 'Holiday'], ['VISIT', 'With client visit'], ['OVER', 'Client visit over time (LOP)'], ['ASKED', 'Extra visit time to answer'], ['LOP', 'With LOP'], ['HALF_LEAVE', 'Part-day leave']];
const STATUS = new Set(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'WFH', 'WORKING', 'HOLIDAY']);
const matches = (r: any, f: string) => !f || (f === 'VISIT' ? r.visits.length > 0 : f === 'OVER' ? r.overMinutes > 0 : f === 'ASKED' ? r.visits.some((v: any) => v.extraStatus === 'PENDING') : f === 'LOP' ? r.lopMinutes > 0 || r.leaveDeduct === 'LOP' : f === 'HALF_LEAVE' ? !!r.leaveHalf : r.status === f);
const part = (r: any) => (r.leaveHalf ? r.leaveWeight ?? 0.5 : 0);
/** An employee's line counted from some of their days. */
const totalsOf = (e: any, rows: any[]) => {
  const s = (f: (r: any) => number) => rows.reduce((t, r) => t + f(r), 0);
  return { ...e, records: rows.length, worked: s(r => +(!!r.checkIn || r.workMinutes > 0)), visitApproved: s(r => r.visits.reduce((t: number, v: any) => t + (+new Date(v.toAt) - +new Date(v.fromAt)) / 6e4, 0)), extraPending: s(r => r.extraPending || 0), late: s(r => +(r.status === 'LATE')), halfDay: s(r => +(r.status === 'HALF_DAY')), absent: s(r => (r.status === 'ABSENT' ? 1 - part(r) : 0)), leave: s(r => r.leaveUsed ?? (r.status === 'LEAVE' ? 1 : part(r))),
    visits: s(r => r.visits.length), visitMinutes: s(r => r.visitMinutes), workMinutes: s(r => r.workMinutes), afterShift: s(r => r.afterShift), extraMinutes: s(r => r.extraMinutes), lopMinutes: s(r => r.lopMinutes) };
};

/** Records tab: counts and hours per employee for a month or year, then every day with its parts. */
export function RecordsReport({ onExport }: { onExport: (fmt: string, qs: string) => void }) {
  const [period, setPeriod] = useState(thisMonth()); const [dep, setDep] = useState(''); const [emp, setEmp] = useState(''); const [status, setStatus] = useState('');
  const deps = useApi<any[]>('/departments'); const emps = useApi<any[]>('/employees');
  const qs = new URLSearchParams({ period, ...(dep ? { departmentId: dep } : {}), ...(emp ? { employeeId: emp } : {}) }).toString();
  const { data, loading, error, reload } = useApi<any>(`/reports/records?${qs}`, [qs]);
  const all: any[] = data?.rows || [], noDays = period.length === 4 && !emp; // a year of everyone has totals only
  const on = noDays ? '' : status, rows = all.filter(r => matches(r, on));
  // With a filter, every number is counted again from the days that match it.
  const people: any[] = !on ? data?.employees || [] : (data?.employees || []).map((e: any) => totalsOf(e, rows.filter(r => r.employeeId === e.id))).filter((e: any) => e.records > 0);
  const xs = !on ? qs : `${qs}&${STATUS.has(on) ? 'status' : 'filter'}=${on}`;
  const sum = (k: string) => people.reduce((t, p) => t + p[k], 0);
  return <>
    <div className="filters"><PeriodPicker value={period} onChange={setPeriod} />
      <select className="input" value={dep} onChange={e => { setDep(e.target.value); setEmp(''); }}><option value="">All departments</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees</option>{emps.data?.filter(e => !dep || e.departmentId === dep).map(d => <option key={d.id} value={d.id}>{d.name} ({d.employeeCode})</option>)}</select>
      <select className="input" value={on} disabled={noDays} title={noDays ? 'Choose one employee or a month to filter by day' : ''} onChange={e => setStatus(e.target.value)}><option value="">All days{data && !noDays ? ` (${all.length})` : ''}</option>{FILTERS.map(([k, l]) => <option key={k} value={k}>{l}{data && !noDays ? ` (${((l: any[]) => `${l.length} day${l.length === 1 ? '' : 's'}, ${new Set(l.map(r => r.employeeId)).size} emp`)(all.filter(r => matches(r, k)))})` : ''}</option>)}</select>
      <button className="btn" onClick={() => onExport('xlsx', xs)}>Export Excel</button><button className="btn" onClick={() => onExport('pdf', xs)}>Export PDF</button></div>
    {error && <p className="small" style={{ color: 'var(--danger)' }}>{error}</p>}
    <div className="grid stats" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', marginBottom: 12 }}>
      {([['Employees', people.filter(p => p.records > 0).length], ['Records', sum('records')], ['Days worked', sum('worked')], ['Hours worked', h(sum('workMinutes'))], ['Client visits', sum('visits')], ['Visit hours', h(sum('visitMinutes'))], ['Leave days', n1(sum('leave'))], ['Extra hours', h(sum('extraMinutes'))], ['LOP hours', h(sum('lopMinutes'))], ...(noDays ? [] : [['Visits over time', rows.reduce((t, r) => t + r.visits.filter((v: any) => v.over > 0).length, 0)], ['LOP after visits', h(rows.reduce((t, r) => t + r.overMinutes, 0))]])] as [string, any][]).map(([l, v]) => <div key={l} className="card stat tint" style={tone(l)}><span className="muted small">{l}</span><div className="v" style={{ fontSize: 20 }}>{data ? v : '…'}</div></div>)}
    </div>
    {people.length === 1 && data && <div className="card" style={{ marginBottom: 14 }}><div className="card-head" style={{ marginBottom: 0 }}><div><h2><EmpLink id={people[0].id} name={people[0].name} /> <span className="small muted">{people[0].employeeCode}</span></h2><p className="small muted">Only this employee{on ? ` has days with “${FILTERS.find(f => f[0] === on)![1]}”` : ''} in {periodName(period)}. All numbers here are theirs.</p></div>{emp && <button className="btn sm" onClick={() => setEmp('')}>Show everyone</button>}</div></div>}
    <div className="card" style={{ marginBottom: 14 }}><div className="card-head"><div><h2>By employee ({people.length}) · {periodName(period)}</h2><p className="small muted">LOP hours = missing hours that are not excused, plus unpaid leave and absent days, the same as in the monthly report and the employee's app. Extra hours count once approved. <b>Visit hours</b> = time really spent away at the client, inside the approved visit; 0h means they did not leave the office in the approved time. Today is counted live up to now. Click a name's row to see only that person.{on && <b> Showing only: {FILTERS.find(f => f[0] === on)![1]}.</b>}</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Records</th><th>Days worked</th><th>Late</th><th>Half days</th><th>Absent</th><th>Leave</th><th>Client visits</th><th>Visit hours</th><th>Hours worked</th><th>In shift</th><th>After shift</th><th>Extra</th><th>LOP hours</th></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={14} rows={4} /> : people.length ? people.map(p => <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => setEmp(emp === p.id ? '' : p.id)}><td><EmpLink id={p.id} name={p.name} /> <span className="small muted">{p.employeeCode}</span></td><td><b>{p.records}</b></td><td>{p.worked}</td><td>{p.late}</td><td>{p.halfDay}</td><td style={red(p.absent)}>{n1(p.absent)}</td><td>{n1(p.leave)}</td><td>{p.visits}</td><td>{h(p.visitMinutes)}{p.visitApproved > 0 && <div className="small muted">of {h(p.visitApproved)} approved</div>}</td><td><b>{h(p.workMinutes)}</b></td><td>{p.afterShift == null ? '–' : h(p.workMinutes - p.afterShift)}</td><td>{p.afterShift == null ? '–' : h(p.afterShift)}</td><td style={p.extraMinutes ? { color: '#16845B', fontWeight: 600 } : undefined}>{h(p.extraMinutes)}{p.extraPending > 0 && <div className="small" style={{ color: '#B45309', fontWeight: 400 }}>+{h(p.extraPending)} waiting</div>}</td><td style={red(p.lopMinutes)}>{h(p.lopMinutes)}</td></tr>) : <tr><td colSpan={14}><Empty text="No employees" /></td></tr>}</tbody></table></div></div>
    <div className="card"><div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Day by day{data && rows.length ? ` (${rows.length})` : ''}</h2><p className="small muted">Each day from start to end: worked, client visit, additional time, leave and LOP.</p></div></div>
      {noDays ? <Empty text="Choose one employee to see every day of the year, or switch to Monthly." /> :
        <div className="table-wrap" style={{ maxHeight: 620, overflowY: 'auto' }}><table><thead><tr><th>Date</th><th>Employee</th><th>Status</th><th>In</th><th>Out</th><th>The day</th><th>In office</th><th>Client visit</th><th>Total</th><th>In shift</th><th>After shift</th><th>Extra</th><th>LOP</th></tr></thead><tbody>
          {loading && !data ? <SkeletonRows cols={13} /> : rows.length ? rows.map((r: any) => <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</td><td><EmpLink id={r.employeeId} name={r.name} /> <span className="small muted">{r.employeeCode}</span></td><td><Badge v={r.status} />{r.leaveHalf && <div className="small muted">Leave: {partLabel({ half: r.leaveHalf, leaveFrom: r.leaveFrom, leaveTo: r.leaveTo, time: r.time })}</div>}{r.leaveUsed != null && <div className="small muted">{r.leaveUsed === 0 ? 'Came on leave day: leave given back' : r.leaveUsed < 1 ? 'Came on leave day: half given back' : 'On leave'}</div>}</td><td>{fmtTime(r.checkIn)}</td><td>{r.live ? <span style={{ color: NOW[r.now?.state]?.[1] || '#16845B', fontWeight: 600 }}>{NOW[r.now?.state]?.[0] || 'Still working'}</span> : fmtTime(r.checkOut)}</td>
            <td style={{ whiteSpace: 'normal', minWidth: 260 }}><DayParts parts={r.parts} />{r.visits.length > 0 && <div style={{ marginTop: 6 }}><VisitLines visits={r.visits} name={r.name} date={r.date} onDone={reload} /></div>}</td><td>{h(r.officeMinutes)}</td><td style={r.visitMinutes ? { color: '#1AA3C9', fontWeight: 600 } : undefined}>{h(r.visitMinutes)}</td><td><b>{h(r.workMinutes)}</b></td><td>{h(r.workMinutes - r.afterShift)}</td><td>{h(r.afterShift)}</td><td>{h(r.extraMinutes)}{r.extraStatus === 'PENDING' && <div className="small" style={{ color: '#B45309' }}>waiting</div>}</td><td style={red(r.lopMinutes || (r.leaveDeduct === 'LOP' ? 1 : 0))}>{r.leaveDeduct === 'LOP' ? '1 day' : h(r.lopMinutes)}</td></tr>) : <tr><td colSpan={13}><Empty text="No records for these filters" /></td></tr>}</tbody></table></div>}
    </div>
  </>;
}
