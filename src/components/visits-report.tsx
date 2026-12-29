'use client';
import { useState } from 'react';
import { fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, EmpLink, SkeletonRows, tone } from '@/components/ui';
import { PeriodPicker, periodName, thisMonth } from '@/components/period';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mins = (v: any) => Math.round((+new Date(v.toAt) - +new Date(v.fromAt)) / 60000);
const h = (m: number) => (m ? fmtMin(m) : '0h');

/** Client visits of a month or year: how many each employee had and the approved hours, then every visit. */
export function VisitsReport({ emps }: { emps: any[] }) {
  const [period, setPeriod] = useState(thisMonth()); const [emp, setEmp] = useState('');
  const year = period.length === 4, qs = `${year ? 'year' : 'month'}=${period}${emp ? `&employeeId=${emp}` : ''}`;
  const { data, loading } = useApi<any[]>(`/visits?${qs}`, [qs]);
  const list = data || [], ok = list.filter(v => v.status === 'APPROVED');
  const people = emps.filter(e => !emp || e.id === emp).map(e => { const all = list.filter(v => v.employeeId === e.id), a = all.filter(v => v.status === 'APPROVED'); return { e, all, a, min: a.reduce((t, v) => t + mins(v), 0), extra: a.reduce((t, v) => t + (v.plannedTo ? Math.round((+new Date(v.toAt) - +new Date(v.plannedTo)) / 60000) : 0), 0), clients: new Set(a.map(v => v.client.trim().toLowerCase())).size }; }).sort((x, y) => y.a.length - x.a.length || x.e.name.localeCompare(y.e.name));
  return <>
    <div className="filters"><PeriodPicker value={period} onChange={setPeriod} /><select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees</option>{emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
    <div className="grid stats" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', marginBottom: 12 }}>{([['Approved visits', ok.length], ['Visit hours', h(ok.reduce((t, v) => t + mins(v), 0))], ['Employees on visits', new Set(ok.map(v => v.employeeId)).size], ['Waiting', list.filter(v => v.status === 'PENDING' || v.extraStatus === 'PENDING').length], ['Rejected', list.filter(v => v.status === 'REJECTED').length]] as [string, any][]).map(([l, v]) => <div key={l} className="card stat tint" style={tone(l)}><span className="muted small">{l}</span><div className="v" style={{ fontSize: 20 }}>{data ? v : '…'}</div></div>)}</div>
    <div className="card" style={{ marginBottom: 14 }}><div className="card-head"><h2>By employee · {periodName(period)}</h2></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th>{year && MON.map(m => <th key={m} style={{ textAlign: 'center' }}>{m}</th>)}<th>Visits</th><th>Hours</th><th>Extra hours added</th><th>Clients</th><th>Waiting</th><th>Rejected</th></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={year ? 19 : 7} rows={4} /> : people.length ? people.map(p => <tr key={p.e.id}><td><EmpLink id={p.e.id} name={p.e.name} /> <span className="small muted">{p.e.employeeCode}</span></td>
          {year && MON.map((m, i) => { const x = p.a.filter(v => +v.date.slice(5, 7) === i + 1); return <td key={m} style={{ textAlign: 'center' }}>{x.length ? <><b style={{ color: '#2F7FC1' }}>{x.length}</b><div className="muted" style={{ fontSize: 10 }}>{h(x.reduce((t, v) => t + mins(v), 0))}</div></> : <span className="muted">·</span>}</td>; })}
          <td><b>{p.a.length}</b></td><td>{h(p.min)}</td><td>{h(p.extra)}</td><td>{p.clients}</td><td>{p.all.filter(v => v.status === 'PENDING' || v.extraStatus === 'PENDING').length}</td><td>{p.all.filter(v => v.status === 'REJECTED').length}</td></tr>) : <tr><td colSpan={19}><Empty text="No employees" /></td></tr>}</tbody></table></div></div>
    <div className="card"><div className="card-head"><h2>All visits · {periodName(period)}</h2></div>
      <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}><table><thead><tr><th>Date</th><th>Employee</th><th>Client</th><th>Time</th><th>Hours</th><th>Purpose</th><th>Status</th></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={7} /> : list.length ? list.map(v => <tr key={v.id}><td style={{ whiteSpace: 'nowrap' }}>{fmtDate(v.date)}</td><td><EmpLink id={v.employeeId} name={v.employee.name} /></td><td style={{ fontWeight: 500 }}>{v.client}</td><td>{fmtTime(v.fromAt)} – {fmtTime(v.toAt)}{v.plannedTo && <div className="small muted">first until {fmtTime(v.plannedTo)}</div>}</td><td>{h(mins(v))}</td><td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{v.purpose || '–'}</td><td><Badge v={v.status} /></td></tr>) : <tr><td colSpan={7}><Empty text="No client visits" /></td></tr>}</tbody></table></div></div>
  </>;
}
