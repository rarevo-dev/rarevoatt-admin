'use client';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { api, fmtDate, fmtDT, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, EmpLink, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

const hhmm = (d: string) => new Date(d).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const mins = (a: string, b: string) => { const m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3); return a && b ? m(b) - m(a) : 0; };

/** Employees' requests to count missing time of a day (came late, short, not recorded). Approved = the day is counted again. */
export function Corrections({ onChanged }: { onChanged?: () => void }) {
  const toast = useToast(); const [status, setStatus] = useState('PENDING');
  const { data, loading, reload } = useApi<any[]>(`/attendance/corrections?status=${status}`, [status]);
  const [m, setM] = useState<any>(null); const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api(`/attendance/corrections/${m.r.id}`, { method: 'PATCH', json: { status: m.status, ...(m.status === 'APPROVED' ? { from: m.from, to: m.to } : {}), note: m.note?.trim() || undefined } });
      toast(m.status === 'APPROVED' ? 'Approved. The day was counted again.' : 'Rejected. The employee is told.'); setM(null); reload(); onChanged?.(); window.dispatchEvent(new Event('rva-devices'));
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  const open = (r: any, s: string) => setM({ r, status: s, from: hhmm(r.fromAt), to: hhmm(r.toAt), note: '' }), len = m ? mins(m.from, m.to) : 0;
  return <div className="card" style={{ marginBottom: 14 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Time corrections{status === 'PENDING' && data?.length ? ` (${data.length})` : ''}</h2><p className="small muted">Employees ask to count time of a day that is missing, for example when they came late or the phone was off. They can ask for any day of a month until its last day.</p></div>
      <select className="input" style={{ width: 150 }} aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option><option value="">All</option></select></div>
    {data && !data.length ? <Empty text={status === 'PENDING' ? 'No corrections waiting' : 'No corrections'} /> : <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}><table><thead><tr><th>Employee</th><th>Day</th><th>Time to count</th><th>The day now</th><th>Reason</th><th>Status</th><th /></tr></thead><tbody>
      {loading && !data ? <SkeletonRows cols={7} rows={3} /> : data?.map(r => <tr key={r.id}><td><EmpLink id={r.employee.id} name={r.employee.name} /> <span className="small muted">{r.employee.employeeCode}</span><div className="small muted">{fmtDT(r.createdAt)}</div></td><td>{fmtDate(r.date)}</td>
        <td><b>{fmtTime(r.fromAt)} – {fmtTime(r.toAt)}</b><div className="small muted">{fmtMin(Math.round((+new Date(r.toAt) - +new Date(r.fromAt)) / 6e4))}</div></td>
        <td>{r.record ? <><Badge v={r.record.status} /><div className="small muted">{r.record.checkIn ? `${fmtTime(r.record.checkIn)} – ${fmtTime(r.record.checkOut)} · ` : ''}{fmtMin(r.record.workMinutes)} worked{r.record.arrivalLateMin > 0 ? ` · late ${r.record.arrivalLateMin}m` : ''}</div></> : <span className="muted">No record</span>}</td>
        <td style={{ whiteSpace: 'normal', maxWidth: 280 }}>{r.reason}{r.adminNote && <div className="small muted">Your note: {r.adminNote}</div>}</td><td><Badge v={r.status} /></td>
        <td><div className="row" style={{ gap: 4 }}><a className="btn sm" href={`/calendar?employee=${r.employee.id}`}>Calendar</a>{['PENDING', 'REJECTED'].includes(r.status) && <button className="btn sm" onClick={() => open(r, 'APPROVED')}><Check size={13} />Approve</button>}{['PENDING', 'APPROVED'].includes(r.status) && <button className="btn sm danger" onClick={() => open(r, 'REJECTED')}><X size={13} />Reject</button>}</div></td></tr>)}
    </tbody></table></div>}
    {m && <Modal title={m.status === 'APPROVED' ? 'Approve time correction' : m.r.status === 'APPROVED' ? 'Take this approval back?' : 'Reject time correction'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Close</button><button className={`btn ${m.status === 'APPROVED' ? 'primary' : 'danger'}`} disabled={busy || (m.status === 'APPROVED' && len <= 0)} onClick={save}>{m.status === 'APPROVED' ? 'Approve' : 'Reject'}</button></>}>
      <p style={{ marginBottom: 10 }}><b>{m.r.employee.name}</b>, {fmtDate(m.r.date)}, asked for {fmtTime(m.r.fromAt)} – {fmtTime(m.r.toAt)}: “{m.r.reason}”</p>
      {m.status === 'APPROVED' ? <><div className="form"><Field label="From"><input className="input" type="time" aria-label="From" value={m.from} onChange={e => setM({ ...m, from: e.target.value })} /></Field><Field label="To"><input className="input" type="time" aria-label="To" value={m.to} onChange={e => setM({ ...m, to: e.target.value })} /></Field></div>
        <p className="small" style={{ margin: '8px 0', fontWeight: 600, color: len > 0 ? '#16845B' : 'var(--danger)' }}>{len > 0 ? `${fmtMin(len)} will count as worked. You can change the time. Hours, late time and LOP of the day are counted again.` : 'The end must be after the start'}</p></>
        : <p className="small muted" style={{ marginBottom: 8 }}>{m.r.status === 'APPROVED' ? 'The time stops counting and the day is counted again.' : 'The day stays as it is.'}</p>}
      <textarea className="input" rows={2} placeholder="Note to the employee (optional)" value={m.note} onChange={e => setM({ ...m, note: e.target.value })} />
    </Modal>}
  </div>;
}
