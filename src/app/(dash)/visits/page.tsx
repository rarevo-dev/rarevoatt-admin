'use client';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { api, fmtDate, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { VisitsReport } from '@/components/visits-report';
import { Badge, Empty, Modal, SkeletonRows, useToast, EmpLink } from '@/components/ui';

const span = (a: string, b: string) => { const m = Math.round((+new Date(b) - +new Date(a)) / 60000); return `${Math.floor(m / 60)}h ${m % 60}m`; };
const hours = (v: any) => span(v.fromAt, v.toAt);

export default function Visits() {
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'report'>('requests');
  const [status, setStatus] = useState('PENDING'); const [emp, setEmp] = useState('');
  const list = useApi<any[]>(`/visits?status=${status}${emp ? `&employeeId=${emp}` : ''}`, [status, emp]); const emps = useApi<any[]>('/employees');
  const [dec, setDec] = useState<any>(null);
  async function decide() {
    try { await api(`/visits/${dec.v.id}${dec.extra ? '/extra' : ''}`, { method: 'PATCH', json: { status: dec.status, note: dec.note || undefined } }); toast(`${dec.extra ? 'Extra time' : 'Visit'} ${dec.status === 'APPROVED' ? 'accepted' : 'rejected'}`); setDec(null); list.reload(); window.dispatchEvent(new Event('rva-devices')); } catch (e: any) { toast(e.message, true); }
  }
  return (<>
    <div className="page-head"><div><h1>Client Visits</h1><div className="muted small">Employees ask for hours away at a client during the shift. Approved hours count as work; time away without an approved visit counts as a break. If a visit takes longer, the employee can ask for extra time. Not back in the office 15 minutes after a visit ends = checked out at its end.</div></div><div className="tabs"><button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Requests</button><button className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Month & year</button></div></div>
    {tab === 'report' ? <VisitsReport emps={emps.data || []} /> : <>
    <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></select>
      <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
    <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Date</th><th>Hours</th><th>Client</th><th>Purpose</th><th>Status</th><th></th></tr></thead>
      <tbody>{list.loading && !list.data ? <SkeletonRows cols={7} /> : list.data?.length ? list.data.map(v => <tr key={v.id}>
        <td><EmpLink id={v.employeeId} name={v.employee.name} /> <span className="muted small">{v.employee.employeeCode}</span></td><td>{fmtDate(v.date)}</td>
        <td>{fmtTime(v.fromAt)} – {fmtTime(v.toAt)} <span className="muted small">({hours(v)})</span>{v.plannedTo && <div className="small muted">First approved until {fmtTime(v.plannedTo)}</div>}
          {v.extraStatus === 'PENDING' && <div className="small" style={{ color: '#B45309', fontWeight: 600 }}>Extra time asked: until {fmtTime(v.extraTo)} (+{span(v.toAt, v.extraTo)})</div>}{v.extraStatus === 'REJECTED' && <div className="small muted">Extra time until {fmtTime(v.extraTo)} rejected</div>}</td><td style={{ fontWeight: 500 }}>{v.client}</td>
        <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{v.purpose || '–'}{v.adminNote && <div className="small muted">Note: {v.adminNote}</div>}{v.extraReason && <div className="small">Extra time: {v.extraReason}</div>}</td><td><Badge v={v.status} /></td>
        <td>{v.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED' })}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => setDec({ v, status: 'REJECTED' })}><X size={13} />Reject</button></div>}
          {v.status === 'APPROVED' && v.extraStatus === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED', extra: true })}><Check size={13} />Accept extra</button><button className="btn sm danger" onClick={() => setDec({ v, status: 'REJECTED', extra: true })}><X size={13} />Reject</button></div>}</td></tr>)
        : <tr><td colSpan={7}><Empty text="No client visits" /></td></tr>}</tbody></table></div></>}
    {dec && <Modal title={dec.extra ? (dec.status === 'APPROVED' ? 'Accept extra visit time' : 'Reject extra visit time') : dec.status === 'APPROVED' ? 'Approve client visit' : 'Reject client visit'} onClose={() => setDec(null)} footer={<><button className="btn" onClick={() => setDec(null)}>Cancel</button><button className={`btn ${dec.status === 'APPROVED' ? 'primary' : 'danger'}`} onClick={decide}>{dec.status === 'APPROVED' ? (dec.extra ? 'Accept' : 'Approve') : 'Reject'}</button></>}>
      <p style={{ marginBottom: 10 }}><b>{dec.v.employee.name}</b> at <b>{dec.v.client}</b>, {fmtDate(dec.v.date)} {fmtTime(dec.v.fromAt)}–{fmtTime(dec.v.toAt)}. {dec.extra ? <>Asked for extra time until <b>{fmtTime(dec.v.extraTo)}</b> (+{span(dec.v.toAt, dec.v.extraTo)}). {dec.status === 'APPROVED' ? 'It will count in the working hours of that day.' : 'It will not count as work.'}</> : dec.status === 'APPROVED' ? 'Time away in these hours counts as work.' : 'Time away counts as a break.'}</p>
      <textarea className="input" rows={3} placeholder="Note to the employee (optional)" value={dec.note || ''} onChange={e => setDec({ ...dec, note: e.target.value })} />
    </Modal>}
  </>);
}
