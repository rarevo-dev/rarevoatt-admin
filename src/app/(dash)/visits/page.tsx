'use client';
import { useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { fmtDate, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { VisitDecide } from '@/components/visit-decide';
import { ChangedLine, VisitCancel, VisitEdit } from '@/components/request-edit';
import { VisitsReport } from '@/components/visits-report';
import { Badge, Empty, SkeletonRows, EmpLink } from '@/components/ui';

const span = (a: string, b: string) => { const m = Math.round((+new Date(b) - +new Date(a)) / 60000); return `${Math.floor(m / 60)}h ${m % 60}m`; };
const hours = (v: any) => span(v.fromAt, v.toAt);

export default function Visits() {
  const [tab, setTab] = useState<'requests' | 'report'>('requests');
  const [status, setStatus] = useState('PENDING'); const [emp, setEmp] = useState('');
  const list = useApi<any[]>(`/visits?status=${status}${emp ? `&employeeId=${emp}` : ''}`, [status, emp]); const emps = useApi<any[]>('/employees');
  const [dec, setDec] = useState<any>(null); const [edit, setEdit] = useState<any>(null); const [cancel, setCancel] = useState<any>(null);
  return (<>
    <div className="page-head"><div><h1>Client Visits</h1><div className="muted small">Employees ask for hours away at a client during the shift. Approved hours count as work; time away without an approved visit counts as a break. If a visit takes longer, the employee can ask for extra time. Not back in the office 15 minutes after a visit ends = checked out at its end.</div></div><div className="tabs"><button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Requests</button><button className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Month & year</button></div></div>
    {tab === 'report' ? <VisitsReport emps={emps.data || []} /> : <>
    <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option><option value="">All</option></select>
      <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
    <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Date</th><th>Hours</th><th>Client</th><th>Purpose</th><th>Status</th><th></th></tr></thead>
      <tbody>{list.loading && !list.data ? <SkeletonRows cols={7} /> : list.data?.length ? list.data.map(v => <tr key={v.id}>
        <td><EmpLink id={v.employeeId} name={v.employee.name} /> <span className="muted small">{v.employee.employeeCode}</span></td><td>{fmtDate(v.date)}</td>
        <td>{fmtTime(v.fromAt)} – {fmtTime(v.toAt)} <span className="muted small">({hours(v)})</span>{v.plannedTo && <div className="small muted">First approved until {fmtTime(v.plannedTo)}</div>}
          {v.extraStatus === 'PENDING' && <div className="small" style={{ color: '#B45309', fontWeight: 600 }}>Extra time asked: until {fmtTime(v.extraTo)} (+{span(v.toAt, v.extraTo)})</div>}{v.extraStatus === 'REJECTED' && <div className="small muted">Extra time until {fmtTime(v.extraTo)} rejected</div>}<ChangedLine r={v} /></td><td style={{ fontWeight: 500 }}>{v.client}</td>
        <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{v.purpose || '–'}{v.adminNote && <div className="small muted">Note: {v.adminNote}</div>}{v.extraReason && <div className="small">Extra time: {v.extraReason}</div>}</td><td><Badge v={v.status} /></td>
        <td><div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{v.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED' })}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => setDec({ v, status: 'REJECTED' })}><X size={13} />Reject</button></div>}
          {v.status === 'APPROVED' && v.extraStatus === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED', extra: true })}><Check size={13} />Accept extra</button><button className="btn sm danger" onClick={() => setDec({ v, status: 'REJECTED', extra: true })}><X size={13} />Reject extra</button></div>}
          {v.status === 'APPROVED' && v.extraStatus !== 'PENDING' && <button className="btn sm danger" title="Take the approval back; the day is calculated again" onClick={() => setDec({ v, status: 'REJECTED' })}><X size={13} />Reject</button>}
          {v.status === 'REJECTED' && <button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED' })}><Check size={13} />Approve</button>}
          {['PENDING', 'APPROVED'].includes(v.status) && <><button className="btn sm" title="Change the date or hours, or add time" onClick={() => setEdit(v)}><Clock size={13} />Set time</button><button className="btn sm" onClick={() => setCancel(v)}><X size={13} />Cancel</button></>}</div></td></tr>)
        : <tr><td colSpan={7}><Empty text="No client visits" /></td></tr>}</tbody></table></div></>}
    {edit && <VisitEdit v={edit} name={edit.employee.name} onClose={() => setEdit(null)} onDone={list.reload} />}
    {cancel && <VisitCancel v={cancel} name={cancel.employee.name} onClose={() => setCancel(null)} onDone={list.reload} />}
    {dec && <VisitDecide v={dec.v} name={dec.v.employee.name} status={dec.status} extra={dec.extra} onClose={() => setDec(null)} onDone={list.reload} />}
  </>);
}
