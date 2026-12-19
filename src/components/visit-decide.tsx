'use client';
import { useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { api, fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { VisitEdit } from '@/components/request-edit';
import { Modal, useToast } from '@/components/ui';

const span = (a: string, b: string) => fmtMin(Math.round((+new Date(b) - +new Date(a)) / 60000));

/** Approve or reject a client visit, take back an approval, or answer a request for extra time. */
export function VisitDecide({ v, name, status, extra, onClose, onDone }: { v: any; name: string; status: 'APPROVED' | 'REJECTED'; extra?: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const yes = status === 'APPROVED', back = !extra && !yes && v.status === 'APPROVED';
  async function decide() {
    setBusy(true);
    try { await api(`/visits/${v.id}${extra ? '/extra' : ''}`, { method: 'PATCH', json: { status, note: note.trim() || undefined } }); toast(`${extra ? 'Extra time' : 'Visit'} ${yes ? 'accepted' : 'rejected'}`); window.dispatchEvent(new Event('rva-devices')); onDone(); onClose(); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  return <Modal title={extra ? (yes ? 'Accept extra visit time' : 'Reject extra visit time') : yes ? 'Approve client visit' : back ? 'Reject this approved visit?' : 'Reject client visit'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className={`btn ${yes ? 'primary' : 'danger'}`} disabled={busy} onClick={decide}>{yes ? (extra ? 'Accept' : 'Approve') : 'Reject'}</button></>}>
    <p style={{ marginBottom: 10 }}><b>{name}</b> at <b>{v.client}</b>, {fmtDate(v.date || v.fromAt)} {fmtTime(v.fromAt)}–{fmtTime(v.toAt)}. {extra ? <>Asked for extra time until <b>{fmtTime(v.extraTo)}</b> (+{span(v.toAt, v.extraTo)}){v.extraReason ? `: “${v.extraReason}”` : ''}. {yes ? 'It will count in the working hours of that day.' : 'It will not count as work.'}</>
      : yes ? 'Time away in these hours counts as work.' : back ? 'It is approved now. After rejecting it, these hours do not count as work any more, the day is calculated again (it can become late, half day or loss of pay) and the employee is told.' : 'Time away counts as a break.'}</p>
    <textarea className="input" rows={3} placeholder={back ? 'Reason for the employee (recommended)' : 'Note to the employee (optional)'} value={note} onChange={e => setNote(e.target.value)} />
  </Modal>;
}

/** The client visits of one day: hours, how long they ran over as loss of pay, and the request for extra time to answer. */
export function VisitLines({ visits, name, date, onDone }: { visits?: any[]; name: string; date: string; onDone: () => void }) {
  const [dec, setDec] = useState<any>(null); const [edit, setEdit] = useState<any>(null);
  if (!visits?.length) return null;
  return <div style={{ display: 'grid', gap: 4 }}>{visits.map(v => <div key={v.id} className="small" style={{ whiteSpace: 'normal' }}>
    <b>{v.client}</b> {fmtTime(v.fromAt)} – {fmtTime(v.toAt)}{v.plannedTo && <span className="muted"> (first until {fmtTime(v.plannedTo)})</span>}
    {v.over > 0 && <span style={{ color: 'var(--danger)', fontWeight: 600 }}> · ran over: {fmtMin(v.over)} LOP</span>}
    {v.extraStatus === 'PENDING' && <div style={{ color: '#B45309', fontWeight: 600, marginTop: 2 }}>Extra time asked: until {fmtTime(v.extraTo)} (+{span(v.toAt, v.extraTo)})<span className="row" style={{ gap: 4, marginTop: 4 }}><button className="btn sm" onClick={() => setDec({ v, status: 'APPROVED' })}><Check size={13} />Accept</button><button className="btn sm danger" onClick={() => setDec({ v, status: 'REJECTED' })}><X size={13} />Reject</button></span></div>}
    {v.extraStatus === 'REJECTED' && <span className="muted"> · extra time until {fmtTime(v.extraTo)} rejected</span>}
    {v.over > 0 && !v.extraStatus && <span className="muted"> · no extra time asked</span>} <button className="btn sm" title="Change the hours or add time" onClick={() => setEdit(v)}><Clock size={12} />Set time</button></div>)}
    {edit && <VisitEdit v={{ ...edit, date, status: 'APPROVED' }} name={name} onClose={() => setEdit(null)} onDone={onDone} />}
    {dec && <VisitDecide v={{ ...dec.v, date }} name={name} status={dec.status} extra onClose={() => setDec(null)} onDone={onDone} />}
  </div>;
}
