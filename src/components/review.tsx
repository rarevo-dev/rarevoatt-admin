'use client';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { api, fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, EmpLink, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

const KIND: Record<string, string> = { MOCK_LOCATION: 'Fake location', LOCATION_JUMP: 'Impossible jump', SIGNALS_CONFLICT: 'WiFi and GPS disagree', UNSURE_EXIT: 'Leaving not sure', NO_LOCATION_AT_END: 'No location at shift end', RETURN_NOT_CONFIRMED: 'Return not confirmed', ARRIVED_NOT_CONFIRMED: 'Arrived, not checked in', LOCATION_OFF: 'Location off', CHECKIN_LIMIT: 'Check-in limit reached' };

/** What needs an admin: extra hours waiting for approval, and attendance the system was not sure about. */
export function Review() {
  const toast = useToast();
  const [status, setStatus] = useState<'OPEN' | 'ALL'>('OPEN');
  const { data, loading, reload } = useApi<any>(`/attendance/review?status=${status}`, [status]);
  const [picked, setPicked] = useState<string[]>([]); const [m, setM] = useState<any>(null); const [busy, setBusy] = useState(false);
  const ot: any[] = data?.overtime || [], ex: any[] = data?.exceptions || [], waiting = ot.filter(x => x.status === 'PENDING');
  const sel = picked.filter(id => waiting.some(x => x.id === id));
  async function save() {
    setBusy(true);
    try {
      if (m.kind === 'ot') { const r = await api('/attendance/overtime', { method: 'POST', json: { ids: m.ids, status: m.status, note: m.note || undefined } }); toast(`${r.updated} day${r.updated === 1 ? '' : 's'} ${m.status === 'APPROVED' ? 'approved' : 'rejected'}`); setPicked([]); }
      else { await api(`/attendance/review/${m.x.id}/resolve`, { method: 'POST', json: { note: m.note || undefined } }); toast('Marked as checked'); }
      setM(null); reload(); window.dispatchEvent(new Event('rva-devices'));
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  const decide = (ids: string[], s: string) => setM({ kind: 'ot', ids, status: s });
  return <>
    <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value as any)}><option value="OPEN">Waiting</option><option value="ALL">All (with history)</option></select></div>
    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Extra hours to approve{waiting.length ? ` (${waiting.length})` : ''}</h2><p className="small muted">Time beyond the full day. Time that completes the 8 hours counts without approval.</p></div>
        {waiting.length > 0 && <div className="row" style={{ gap: 6 }}><button className="btn" onClick={() => setPicked(sel.length === waiting.length ? [] : waiting.map(x => x.id))}>{sel.length === waiting.length ? 'Select none' : 'Select all'}</button><button className="btn primary" disabled={!sel.length} onClick={() => decide(sel, 'APPROVED')}><Check size={14} />Approve {sel.length || ''}</button><button className="btn danger" disabled={!sel.length} onClick={() => decide(sel, 'REJECTED')}><X size={14} />Reject {sel.length || ''}</button></div>}</div>
      <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}><table><thead><tr><th style={{ width: 28 }} /><th>Employee</th><th>Date</th><th>In</th><th>Out</th><th>Worked</th><th>Extra</th><th>Status</th><th /></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={9} rows={3} /> : ot.length ? ot.map(x => <tr key={x.id}><td>{x.status === 'PENDING' && <input type="checkbox" checked={sel.includes(x.id)} onChange={e => setPicked(e.target.checked ? [...picked, x.id] : picked.filter(i => i !== x.id))} />}</td>
          <td><EmpLink id={x.employee.id} name={x.employee.name} /> <span className="small muted">{x.employee.employeeCode}</span></td><td>{fmtDate(x.date)}</td><td>{fmtTime(x.checkIn)}</td><td>{fmtTime(x.checkOut)}</td><td>{fmtMin(x.workMinutes)}</td><td style={{ fontWeight: 600, color: '#16845B' }}>{fmtMin(x.minutes)}</td>
          <td><Badge v={x.status} />{x.note && <div className="small muted">{x.note}</div>}</td><td><div className="row" style={{ gap: 4 }}>{x.status !== 'APPROVED' && <button className="btn sm" onClick={() => decide([x.id], 'APPROVED')}><Check size={13} />Approve</button>}{x.status !== 'REJECTED' && <button className="btn sm danger" onClick={() => decide([x.id], 'REJECTED')}><X size={13} />Reject</button>}</div></td></tr>)
          : <tr><td colSpan={9}><Empty text="No extra hours waiting" /></td></tr>}</tbody></table></div>
    </div>
    <div className="card">
      <div className="card-head"><div><h2>Attendance to check{ex.filter(x => x.status === 'OPEN').length ? ` (${ex.filter(x => x.status === 'OPEN').length})` : ''}</h2><p className="small muted">The system was not sure here and changed nothing because of it. Correct the day in the employee's calendar if needed, then mark it as checked.</p></div></div>
      <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}><table><thead><tr><th>Employee</th><th>Date</th><th>What</th><th>Details</th><th>Status</th><th /></tr></thead><tbody>
        {loading && !data ? <SkeletonRows cols={6} rows={3} /> : ex.length ? ex.map(x => <tr key={x.id}><td><EmpLink id={x.employee.id} name={x.employee.name} /> <span className="small muted">{x.employee.employeeCode}</span></td><td>{fmtDate(x.date)}</td><td style={{ fontWeight: 500 }}>{KIND[x.kind] || x.kind}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 420 }}>{x.detail}{x.note && <div className="small muted">Note: {x.note}</div>}</td><td><Badge v={x.status === 'OPEN' ? 'PENDING' : 'APPROVED'} label={x.status === 'OPEN' ? 'To check' : 'Checked'} /></td>
          <td><div className="row" style={{ gap: 4 }}><a className="btn sm" href={`/calendar?employee=${x.employee.id}`}>Open calendar</a>{x.status === 'OPEN' && <button className="btn sm" onClick={() => setM({ kind: 'ex', x })}><Check size={13} />Checked</button>}</div></td></tr>)
          : <tr><td colSpan={6}><Empty text="Nothing to check" /></td></tr>}</tbody></table></div>
    </div>
    {m && <Modal title={m.kind === 'ex' ? 'Mark as checked' : m.status === 'APPROVED' ? 'Approve extra hours' : 'Reject extra hours'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Cancel</button><button className={`btn ${m.status === 'REJECTED' ? 'danger' : 'primary'}`} disabled={busy} onClick={save}>{m.kind === 'ex' ? 'Checked' : m.status === 'APPROVED' ? 'Approve' : 'Reject'}</button></>}>
      <p style={{ marginBottom: 10 }}>{m.kind === 'ex' ? `${m.x.employee.name}, ${fmtDate(m.x.date)}: ${m.x.detail}` : `${m.ids.length} day${m.ids.length === 1 ? '' : 's'}. ${m.status === 'APPROVED' ? 'The time counts as extra hours.' : 'The time does not count as extra hours. The normal 8 hours stay.'}`}</p>
      <Field label="Note (optional)" full><input className="input" value={m.note || ''} onChange={e => setM({ ...m, note: e.target.value })} /></Field>
    </Modal>}
  </>;
}

const TYPE: Record<string, [string, string]> = { NORMAL: ['Working', '#16845B'], VISIT: ['Client visit', '#2F7FC1'], ADDITIONAL: ['Additional time', '#7A5AF8'] };
const HOW: Record<string, string> = { geofence: 'Automatic', system: 'Automatic', manual: 'By admin', app: 'In the app', wfh: 'From home', anywhere: 'From anywhere' };
/** The separate sessions of one day. */
export function Sessions({ list }: { list?: any[] }) {
  if (!list?.length) return null;
  return <><h3 style={{ margin: '14px 0 8px' }}>Sessions</h3><div className="table-wrap" style={{ marginBottom: 14 }}><table><thead><tr><th>Type</th><th>In</th><th>Out</th><th>Time</th><th>How</th><th>Sure</th></tr></thead><tbody>
    {list.map((s, i) => <tr key={i} style={{ boxShadow: `inset 3px 0 0 ${TYPE[s.type][1]}` }}><td style={{ color: TYPE[s.type][1], fontWeight: 600 }}>{TYPE[s.type][0]}</td><td>{fmtTime(s.in)}</td><td>{s.out ? fmtTime(s.out) : 'Now'}</td><td>{fmtMin(s.minutes)}</td>
      <td className="small">{HOW[s.inSource] || '–'}{s.verify === 'UNVERIFIED' && <span className="lop"> · not confirmed</span>}</td><td className="small">{s.confidence ? ({ HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' } as any)[s.confidence] : '–'}</td></tr>)}
  </tbody></table></div></>;
}
