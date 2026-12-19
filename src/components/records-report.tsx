'use client';
import { useState } from 'react';
import { fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, EmpLink, SkeletonRows } from '@/components/ui';
import { DayParts } from '@/components/day-parts';
import { partLabel } from '@/components/leave';
import { PeriodPicker, periodName, thisMonth } from '@/components/period';

const h = (m: number) => (m ? fmtMin(m) : '0h');
const red = (n: number) => (n ? { color: 'var(--danger)', fontWeight: 600 } : undefined);
const n1 = (n: number) => (Number.isInteger(n) ? n : n.toFixed(1));

/** Records tab: counts and hours per employee for a month or year, then every day with its parts. */
export function RecordsReport({ onExport }: { onExport: (fmt: string, qs: string) => void }) {
  const [period, setPeriod] = useState(thisMonth()); const [dep, setDep] = useState(''); const [emp, setEmp] = useState(''); const [status, setStatus] = useState('');
  const deps = useApi<any[]>('/departments'); const emps = useApi<any[]>('/employees');
  const qs = new URLSearchParams({ period, ...(dep ? { departmentId: dep } : {}), ...(emp ? { employeeId: emp } : {}) }).toString();
  const { data, loading, error } = useApi<any>(`/reports/records?${qs}`, [qs]);
  const people: any[] = data?.employees || [], rows = (data?.rows || []).filter((r: any) => !status || (status === 'VISIT' ? r.visitMinutes > 0 : status === 'HALF_LEAVE' ? r.leaveHalf : status === 'LOP' ? r.lopMinutes > 0 || r.leaveDeduct === 'LOP' : r.status === status));
  const sum = (k: string) => people.reduce((t, p) => t + p[k], 0);
  return <>
    <div className="filters"><PeriodPicker value={period} onChange={setPeriod} />
      <select className="input" value={dep} onChange={e => { setDep(e.target.value); setEmp(''); }}><option value="">All departments</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees</option>{emps.data?.filter(e => !dep || e.departmentId === dep).map(d => <option key={d.id} value={d.id}>{d.name} ({d.employeeCode})</option>)}</select>
      <button className="btn" onClick={() => onExport('xlsx', qs)}>Export Excel</button><button className="btn" onClick={() => onExport('pdf', qs)}>Export PDF</button></div>
    {error && <p className="small" style={{ color: 'var(--danger)' }}>{error}</p>}
    <div className="grid stats" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', marginBottom: 12 }}>
      {([['Records', sum('records')], ['Days worked', sum('worked')], ['Hours worked', h(sum('workMinutes'))], ['Client visits', sum('visits')], ['Visit hours', h(sum('visitMinutes'))], ['Leave days', n1(sum('leave'))], ['Extra hours', h(sum('extraMinutes'))], ['LOP hours', h(sum('lopMinutes'))]] as [string, any][]).map(([l, v]) => <div key={l} className="card stat"><span className="muted small">{l}</span><div className="v" style={{ fontSize: 20 }}>{data ? v : '…'}</div></div>)}
    </div>
    <div className="card" style={{ marginBottom: 14 }}><div className="card-head"><div><h2>By employee · {periodName(period)}</h2><p className="small muted">LOP hours = hours short of the full day on finished days. Extra hours count once approved. Click a name's row to see only that person.</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Records</th><th>Days worked</th><th>Late</th><th>Half days</th><th>Absent</th><th>Leave</th><th>Client visits</th><th>Visit hours</th><th>Hours worked</th><th>In shift</th><th>After shift</th><th>Extra</th><th>LOP hours</th></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={14} rows={4} /> : people.length ? people.map(p => <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => setEmp(emp === p.id ? '' : p.id)}><td><EmpLink id={p.id} name={p.name} /> <span className="small muted">{p.employeeCode}</span></td><td><b>{p.records}</b></td><td>{p.worked}</td><td>{p.late}</td><td>{p.halfDay}</td><td style={red(p.absent)}>{n1(p.absent)}</td><td>{n1(p.leave)}</td><td>{p.visits}</td><td>{h(p.visitMinutes)}</td><td><b>{h(p.workMinutes)}</b></td><td>{p.afterShift == null ? '–' : h(p.workMinutes - p.afterShift)}</td><td>{p.afterShift == null ? '–' : h(p.afterShift)}</td><td style={p.extraMinutes ? { color: '#16845B', fontWeight: 600 } : undefined}>{h(p.extraMinutes)}</td><td style={red(p.lopMinutes)}>{h(p.lopMinutes)}</td></tr>) : <tr><td colSpan={14}><Empty text="No employees" /></td></tr>}</tbody></table></div></div>
    <div className="card"><div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Day by day{data && rows.length ? ` (${rows.length})` : ''}</h2><p className="small muted">Each day from start to end: worked, client visit, additional time, leave and LOP.</p></div>
      <select className="input" style={{ width: 180 }} value={status} onChange={e => setStatus(e.target.value)}><option value="">All days</option><option value="VISIT">With client visit</option><option value="LOP">With LOP</option><option value="HALF_LEAVE">Half-day leave</option>{['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'WFH', 'HOLIDAY'].map(s => <option key={s} value={s}>{s === 'WFH' ? s : s[0] + s.slice(1).toLowerCase().replace('_', ' ')}</option>)}</select></div>
      {period.length === 4 && !emp ? <Empty text="Choose one employee to see every day of the year, or switch to Monthly." /> :
        <div className="table-wrap" style={{ maxHeight: 620, overflowY: 'auto' }}><table><thead><tr><th>Date</th><th>Employee</th><th>Status</th><th>In</th><th>Out</th><th>The day</th><th>In office</th><th>Client visit</th><th>Total</th><th>In shift</th><th>After shift</th><th>Extra</th><th>LOP</th></tr></thead><tbody>
          {loading && !data ? <SkeletonRows cols={13} /> : rows.length ? rows.map((r: any) => <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</td><td><EmpLink id={r.employeeId} name={r.name} /> <span className="small muted">{r.employeeCode}</span></td><td><Badge v={r.status} />{r.leaveHalf && <div className="small muted">Leave: {partLabel({ half: r.leaveHalf, leaveFrom: r.leaveFrom, leaveTo: r.leaveTo, time: r.time })}</div>}{r.leaveUsed != null && <div className="small muted">{r.leaveUsed === 0 ? 'Came on leave day: leave given back' : r.leaveUsed < 1 ? 'Came on leave day: half given back' : 'On leave'}</div>}</td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td>
            <td style={{ whiteSpace: 'normal', minWidth: 260 }}><DayParts parts={r.parts} /></td><td>{h(r.officeMinutes)}</td><td style={r.visitMinutes ? { color: '#2F7FC1', fontWeight: 600 } : undefined}>{h(r.visitMinutes)}</td><td><b>{h(r.workMinutes)}</b></td><td>{h(r.workMinutes - r.afterShift)}</td><td>{h(r.afterShift)}</td><td>{h(r.extraMinutes)}{r.extraStatus === 'PENDING' && <div className="small" style={{ color: '#B45309' }}>waiting</div>}</td><td style={red(r.lopMinutes || (r.leaveDeduct === 'LOP' ? 1 : 0))}>{r.leaveDeduct === 'LOP' ? '1 day' : h(r.lopMinutes)}</td></tr>) : <tr><td colSpan={13}><Empty text="No records for these filters" /></td></tr>}</tbody></table></div>}
    </div>
  </>;
}
