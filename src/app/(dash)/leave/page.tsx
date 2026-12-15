'use client';
import { useEffect, useState } from 'react';
import { Check, X, Plus, Trash2, Pencil } from 'lucide-react';
import { api, fmtDate } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';
import { DayChips, reqDays } from '@/components/leave';

export default function Leave() {
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'types' | 'holidays'>('requests'); const [status, setStatus] = useState('PENDING');
  const [emp, setEmp] = useState('');
  const reqs = useApi<any[]>(`/leave/requests?status=${status}${emp ? `&employeeId=${emp}` : ''}`, [status, emp]);
  const types = useApi<any[]>('/leave/types'); const hols = useApi<any[]>('/leave/holidays'); const emps = useApi<any[]>('/employees');
  const settings = useApi<any>('/admin/settings');
  const [m, setM] = useState<any>(null); const [dec, setDec] = useState<any>(null);
  const [absentUsesLeave, setAbsent] = useState(true);
  useEffect(() => { if (settings.data) setAbsent(settings.data.absentUsesLeave !== false); }, [settings.data]);

  async function decide() {
    try { await api(`/leave/requests/${dec.r.id}`, { method: 'PATCH', json: { status: dec.status, note: dec.note || undefined } }); toast(`Leave ${dec.status.toLowerCase()}`); setDec(null); reqs.reload(); window.dispatchEvent(new Event('rva-devices')); } catch (e: any) { toast(e.message, true); }
  }
  async function save() {
    try {
      if (m.kind === 'type') {
        const body = { name: m.name, daysYear: +m.daysYear, monthlyLimit: m.monthlyLimit === '' || m.monthlyLimit == null ? null : +m.monthlyLimit, carryForward: !!m.carryForward, forAbsence: !!m.forAbsence };
        await api(m.id ? `/leave/types/${m.id}` : '/leave/types', { method: m.id ? 'PATCH' : 'POST', json: body }); types.reload();
      } else { await api('/leave/holidays', { method: 'POST', json: m }); hols.reload(); }
      setM(null); toast('Saved');
    } catch (e: any) { toast(e.message, true); }
  }
  async function setAbsentRule(v: boolean) {
    setAbsent(v);
    try { await api('/admin/settings', { method: 'PUT', json: { absentUsesLeave: v } }); toast(v ? 'Absent days now use a leave when available' : 'Absent days are always loss of pay'); } catch (e: any) { toast(e.message, true); }
  }
  const year = new Date().getFullYear();

  return (<>
    <div className="page-head"><h1>Leave Management</h1>
      <div className="tabs">{[['requests', 'Requests'], ['types', 'Leave policy'], ['holidays', 'Holidays']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k as any)}>{l}</button>)}</div></div>
    {tab === 'requests' && <>
      <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></select>
        <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees (history)</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <span className="small muted">Red days are loss of pay (no leave left in that month).</span></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Type</th><th>Days</th><th>Paid / LOP</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>{reqs.loading && !reqs.data ? <SkeletonRows cols={7} /> : reqs.data?.length ? reqs.data.map(r => <tr key={r.id}><td><b style={{ fontWeight: 500 }}>{r.employee.name}</b> <span className="muted small">{r.employee.employeeCode}</span></td><td>{r.leaveType.name}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 280 }}><DayChips r={r} /></td>
          <td>{r.paidDays} paid{r.lopDays > 0 && <> · <span className="lop">{r.lopDays} LOP</span></>}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>{r.reason || '–'}</td><td><Badge v={r.status} /></td>
          <td>{r.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ r, status: 'APPROVED' })}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => setDec({ r, status: 'REJECTED' })}><X size={13} />Reject</button></div>}</td></tr>) : <tr><td colSpan={7}><Empty text="No leave requests" /></td></tr>}</tbody></table></div>
    </>}
    {tab === 'types' && <>
      <div className="card" style={{ marginBottom: 12 }}>
        <p style={{ marginBottom: 8 }}>Each leave type's yearly days are split equally over the 12 months. An employee can use what has built up so far; unused days move to the next month when <b>carry forward</b> is on. A <b>monthly limit</b> caps how many days one month can use.</p>
        <label className="row small"><input type="checkbox" checked={absentUsesLeave} onChange={e => setAbsentRule(e.target.checked)} />Absent days use one leave of the type marked "Used for absent days" when the month still has one; otherwise they are loss of pay.</label>
      </div>
      <div style={{ marginBottom: 10 }}><button className="btn primary" onClick={() => setM({ kind: 'type', daysYear: 12, carryForward: true, monthlyLimit: '' })}><Plus size={15} />Add leave type</button></div>
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Days / year</th><th>Per month</th><th>Monthly limit</th><th>Carry forward</th><th>Used for absent days</th><th></th></tr></thead><tbody>{types.data?.length ? types.data.map(t => <tr key={t.id}><td style={{ fontWeight: 500 }}>{t.name}</td><td>{t.daysYear}</td><td>{(t.daysYear / 12).toFixed(2)}</td><td>{t.monthlyLimit ?? 'No limit'}</td><td>{t.carryForward ? 'Yes' : 'No'}</td><td>{t.forAbsence ? <Badge v="PRESENT" label="Yes" /> : '–'}</td>
        <td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="Edit" onClick={() => setM({ kind: 'type', ...t, monthlyLimit: t.monthlyLimit ?? '' })}><Pencil size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={async () => { if (!confirm(`Delete leave type "${t.name}"?`)) return; try { await api(`/leave/types/${t.id}`, { method: 'DELETE' }); types.reload(); } catch (e: any) { toast(e.message, true); } }}><Trash2 size={15} /></button></div></td></tr>) : <tr><td colSpan={7}><Empty text="No leave types yet" /></td></tr>}</tbody></table></div></>}
    {tab === 'holidays' && <><div className="row" style={{ marginBottom: 10 }}><button className="btn primary" onClick={() => setM({ kind: 'holiday' })}><Plus size={15} />Add holiday</button><span className="muted small">{hols.data?.length ?? 0} holidays in {year}. Holidays and weekly offs are not counted as leave.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Holiday</th><th></th></tr></thead><tbody>{hols.data?.length ? hols.data.map(h => <tr key={h.id}><td>{fmtDate(h.date)}</td><td>{h.name}</td><td><button className="icon-btn" onClick={async () => { await api(`/leave/holidays/${h.id}`, { method: 'DELETE' }); hols.reload(); }}><Trash2 size={15} /></button></td></tr>) : <tr><td colSpan={3}><Empty text="No holidays configured" /></td></tr>}</tbody></table></div></>}
    {m && <Modal title={m.kind === 'type' ? (m.id ? 'Edit leave type' : 'Add leave type') : 'Add holiday'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Cancel</button><button className="btn primary" disabled={!m.name} onClick={save}>Save</button></>}>
      <div className="form"><Field label="Name"><input className="input" value={m.name || ''} onChange={e => setM({ ...m, name: e.target.value })} /></Field>
        {m.kind === 'type' ? <>
          <Field label="Days per year"><input className="input" type="number" min={0} value={m.daysYear} onChange={e => setM({ ...m, daysYear: e.target.value })} /></Field>
          <Field label="Monthly limit (blank = no limit)"><input className="input" type="number" min={0} step={0.5} value={m.monthlyLimit} onChange={e => setM({ ...m, monthlyLimit: e.target.value })} /></Field>
          <Field label="Per month"><input className="input" disabled value={((+m.daysYear || 0) / 12).toFixed(2)} /></Field>
          <label className="row small full"><input type="checkbox" checked={!!m.carryForward} onChange={e => setM({ ...m, carryForward: e.target.checked })} />Carry forward: unused days move to the next month</label>
          <label className="row small full"><input type="checkbox" checked={!!m.forAbsence} onChange={e => setM({ ...m, forAbsence: e.target.checked })} />Used for absent days (only one type can be)</label>
        </> : <Field label="Date"><input className="input" type="date" value={m.date || ''} onChange={e => setM({ ...m, date: e.target.value })} /></Field>}</div>
    </Modal>}
    {dec && <Modal title={dec.status === 'APPROVED' ? 'Approve leave' : 'Reject leave'} onClose={() => setDec(null)} footer={<><button className="btn" onClick={() => setDec(null)}>Cancel</button><button className={`btn ${dec.status === 'APPROVED' ? 'primary' : 'danger'}`} onClick={decide}>{dec.status === 'APPROVED' ? 'Approve' : 'Reject'}</button></>}>
      <p style={{ marginBottom: 8 }}><b>{dec.r.employee.name}</b>: {dec.r.leaveType.name}, {reqDays(dec.r).length} day(s).</p>
      <DayChips r={dec.r} />
      {dec.status === 'APPROVED' && <p className="small muted" style={{ margin: '8px 0' }}>Paid and loss-of-pay days are worked out again with the balance at approval time.</p>}
      <textarea className="input" rows={3} style={{ marginTop: 8 }} placeholder="Note to the employee (optional)" value={dec.note || ''} onChange={e => setDec({ ...dec, note: e.target.value })} />
    </Modal>}
  </>);
}
