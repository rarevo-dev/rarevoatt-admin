'use client';
import { useState } from 'react';
import { Check, X, Plus, Trash2 } from 'lucide-react';
import { api, fmtDate } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

export default function Leave() {
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'types' | 'holidays'>('requests'); const [status, setStatus] = useState('PENDING');
  const [emp, setEmp] = useState('');
  const reqs = useApi<any[]>(`/leave/requests?status=${status}${emp ? `&employeeId=${emp}` : ''}`, [status, emp]);
  const types = useApi<any[]>('/leave/types'); const hols = useApi<any[]>('/leave/holidays'); const emps = useApi<any[]>('/employees');
  const [m, setM] = useState<any>(null);
  async function decide(id: string, s: string) { try { await api(`/leave/requests/${id}`, { method: 'PATCH', json: { status: s } }); toast(`Leave ${s.toLowerCase()}`); reqs.reload(); } catch (e: any) { toast(e.message, true); } }
  async function save() {
    try { if (m.kind === 'type') { await api('/leave/types', { method: 'POST', json: m }); types.reload(); } else { await api('/leave/holidays', { method: 'POST', json: m }); hols.reload(); } setM(null); toast('Saved'); } catch (e: any) { toast(e.message, true); }
  }
  return (<>
    <div className="page-head"><h1>Leave Management</h1>
      <div className="tabs">{[['requests', 'Requests'], ['types', 'Leave types'], ['holidays', 'Holidays']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k as any)}>{l}</button>)}</div></div>
    {tab === 'requests' && <>
      <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></select>
        <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees (history)</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>{reqs.loading && !reqs.data ? <SkeletonRows cols={7} /> : reqs.data?.length ? reqs.data.map(r => <tr key={r.id}><td><b style={{ fontWeight: 500 }}>{r.employee.name}</b> <span className="muted small">{r.employee.employeeCode}</span></td><td>{r.leaveType.name}</td><td>{fmtDate(r.fromDate)}</td><td>{fmtDate(r.toDate)}</td><td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{r.reason || '–'}</td><td><Badge v={r.status} /></td>
          <td>{r.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => decide(r.id, 'APPROVED')}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => decide(r.id, 'REJECTED')}><X size={13} />Reject</button></div>}</td></tr>) : <tr><td colSpan={7}><Empty text="No leave requests" /></td></tr>}</tbody></table></div>
    </>}
    {tab === 'types' && <><div style={{ marginBottom: 10 }}><button className="btn primary" onClick={() => setM({ kind: 'type', daysYear: 12 })}><Plus size={15} />Add leave type</button></div>
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Days / year</th></tr></thead><tbody>{types.data?.map(t => <tr key={t.id}><td>{t.name}</td><td>{t.daysYear}</td></tr>)}</tbody></table></div></>}
    {tab === 'holidays' && <><div style={{ marginBottom: 10 }}><button className="btn primary" onClick={() => setM({ kind: 'holiday' })}><Plus size={15} />Add holiday</button></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Holiday</th><th></th></tr></thead><tbody>{hols.data?.length ? hols.data.map(h => <tr key={h.id}><td>{fmtDate(h.date)}</td><td>{h.name}</td><td><button className="icon-btn" onClick={async () => { await api(`/leave/holidays/${h.id}`, { method: 'DELETE' }); hols.reload(); }}><Trash2 size={15} /></button></td></tr>) : <tr><td colSpan={3}><Empty text="No holidays configured" /></td></tr>}</tbody></table></div></>}
    {m && <Modal title={m.kind === 'type' ? 'Add leave type' : 'Add holiday'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <div className="form"><Field label="Name"><input className="input" value={m.name || ''} onChange={e => setM({ ...m, name: e.target.value })} /></Field>
        {m.kind === 'type' ? <Field label="Days per year"><input className="input" type="number" value={m.daysYear} onChange={e => setM({ ...m, daysYear: e.target.value })} /></Field> : <Field label="Date"><input className="input" type="date" value={m.date || ''} onChange={e => setM({ ...m, date: e.target.value })} /></Field>}</div>
    </Modal>}
  </>);
}
