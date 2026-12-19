'use client';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api, fmtDate, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { KIND_LABEL, reqDays } from '@/components/leave';
import { Field, Modal, useToast } from '@/components/ui';

const iso = (d: string) => d.slice(0, 10);
const hhmm = (d: string) => new Date(d).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
const mins = (a: string, b: string) => { const m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3); return a && b ? m(b) - m(a) : 0; };
const long = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

/** "Changed by the employee · was 17 Dec, 2:00 pm – 4:00 pm" under a request that was changed after it was sent. */
export const ChangedLine = ({ r }: { r: any }) => (r.changedAt ? <div className="small muted" style={{ whiteSpace: 'normal' }}>Changed by {r.changedBy === 'admin' ? 'admin' : 'the employee'} · was {r.changedFrom}</div> : null);

interface Line { date: string; kind: string; from: string; to: string }

/** Admin changes the dates, full / half day or hours and kind of a waiting or approved request. `rows`: everything asked for together. */
export function LeaveRequestEdit({ rows, onClose, onDone }: { rows: any[]; onClose: () => void; onDone: () => void }) {
  const r = rows[0], wfh = r.kind === 'WFH', toast = useToast(), types = useApi<any[]>('/leave/types');
  const [lines, setLines] = useState<Line[]>(rows.flatMap(x => reqDays(x).map(d => ({ date: iso(d), kind: x.half || 'FULL', from: x.leaveFrom || x.time?.from || '10:00', to: x.leaveTo || x.time?.to || '12:00' }))).sort((a, b) => a.date.localeCompare(b.date)));
  const [type, setType] = useState(r.leaveTypeId || ''); const [note, setNote] = useState(''); const [add, setAdd] = useState(''); const [busy, setBusy] = useState(false);
  const set = (i: number, p: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const bad = !lines.length || lines.some(l => l.kind === 'HOURS' && (!l.from || !l.to || l.from === l.to));
  function addDate(d: string) { if (d && !lines.some(l => l.date === d)) setLines([...lines, { date: d, kind: 'FULL', from: '10:00', to: '12:00' }].sort((a, b) => a.date.localeCompare(b.date))); setAdd(''); }
  async function save() {
    setBusy(true);
    try {
      const out = await api(`/leave/requests/${r.id}/edit`, { method: 'PUT', json: { dates: lines.map(l => l.date), parts: Object.fromEntries(lines.map(l => [l.date, l.kind === 'HOURS' ? `${l.from}-${l.to}` : l.kind])), leaveTypeId: type || undefined, note: note.trim() || undefined } });
      toast(`Saved${wfh || out.status !== 'APPROVED' ? '' : `: ${out.paid} paid, ${out.lop} loss of pay`}. The employee is told.`); onDone(); onClose();
    } catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  return <Modal title={`Change ${KIND_LABEL[r.kind].toLowerCase()} of ${r.employee.name}`} wide={620} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Close</button><button className="btn primary" disabled={bad || busy} onClick={save}>Save changes</button></>}>
    <p className="small muted" style={{ marginBottom: 10 }}>{r.status === 'APPROVED' ? 'It stays approved. The balance and these days are worked out again.' : 'It stays waiting until you approve it.'} The employee gets a message and sees the change in the app.{r.reason && <> Their reason: “{r.reason}”</>}</p>
    <div style={{ display: 'grid', gap: 6 }}>{lines.map((l, i) => <div key={l.date} className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b style={{ minWidth: 100 }}>{fmtDate(l.date)}</b>
      {wfh ? <span className="small muted">Work from home</span> : <select className="input" style={{ width: 130 }} aria-label={`Part of ${l.date}`} value={l.kind} onChange={e => set(i, { kind: e.target.value })}><option value="FULL">Full day</option><option value="FIRST">Morning</option><option value="SECOND">Evening</option><option value="HOURS">Hours</option></select>}
      {l.kind === 'HOURS' && <><input className="input" style={{ width: 120 }} type="time" aria-label="From" value={l.from} onChange={e => set(i, { from: e.target.value })} /><span>to</span><input className="input" style={{ width: 120 }} type="time" aria-label="To" value={l.to} onChange={e => set(i, { to: e.target.value })} /></>}
      <button className="icon-btn" title="Remove this date" onClick={() => setLines(lines.filter((_, j) => j !== i))}><X size={15} /></button></div>)}</div>
    <div className="row" style={{ gap: 6, margin: '10px 0' }}><input className="input" type="date" style={{ width: 160 }} aria-label="Date to add" value={add} onChange={e => setAdd(e.target.value)} /><button className="btn" disabled={!add} onClick={() => addDate(add)}><Plus size={14} />Add date</button>
      {!wfh && lines.length > 1 && <select className="input" style={{ width: 170 }} aria-label="Set all dates" value="" onChange={e => setLines(lines.map(l => ({ ...l, kind: e.target.value })))}><option value="">Set all dates to…</option><option value="FULL">Full day</option><option value="FIRST">Morning</option><option value="SECOND">Evening</option></select>}</div>
    {!wfh && <Field label="Kind of leave"><select className="input" value={type} onChange={e => setType(e.target.value)}>{!type && <option value="">Not set</option>}{types.data?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>}
    <textarea className="input" rows={2} style={{ marginTop: 10 }} placeholder="Note to the employee (optional)" value={note} onChange={e => setNote(e.target.value)} />
  </Modal>;
}

/** Admin sets the date and hours of a client visit, also adding time the employee did not ask for. */
export function VisitEdit({ v, name, onClose, onDone }: { v: any; name: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast(), [date, setDate] = useState(iso(v.date)), [from, setFrom] = useState(hhmm(v.fromAt)), [to, setTo] = useState(hhmm(v.extraStatus === 'PENDING' && v.extraTo ? v.extraTo : v.toAt));
  const [client, setClient] = useState(v.client); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const total = mins(from, to), diff = total - mins(hhmm(v.fromAt), hhmm(v.toAt)), ok = v.status === 'APPROVED';
  async function save(approve: boolean) {
    setBusy(true);
    try { await api(`/visits/${v.id}`, { method: 'PUT', json: { date, from, to, client, note: note.trim() || undefined, approve } }); toast(approve ? 'Time set and approved' : 'Saved. The employee is told.'); window.dispatchEvent(new Event('rva-devices')); onDone(); onClose(); }
    catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  const bad = busy || !date || total <= 0 || !client.trim();
  return <Modal title={`Set visit time of ${name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Close</button><button className={`btn${ok ? ' primary' : ''}`} disabled={bad} onClick={() => save(false)}>Save</button>{!ok && <button className="btn primary" disabled={bad} onClick={() => save(true)}>Save and approve</button>}</>}>
    <p className="small muted" style={{ marginBottom: 10 }}>Now {fmtTime(v.fromAt)} – {fmtTime(v.toAt)}. {ok ? 'It stays approved and the day is counted again with the new hours.' : 'It is waiting for approval.'} The employee gets a message and sees the change in the app.</p>
    <div className="form"><Field label="Date"><input className="input" type="date" aria-label="Date" value={date} onChange={e => setDate(e.target.value)} /></Field><Field label="Client"><input className="input" aria-label="Client" value={client} onChange={e => setClient(e.target.value)} /></Field>
      <Field label="From"><input className="input" type="time" aria-label="From" value={from} onChange={e => setFrom(e.target.value)} /></Field><Field label="To"><input className="input" type="time" aria-label="To" value={to} onChange={e => setTo(e.target.value)} /></Field></div>
    <div className="row" style={{ gap: 6, margin: '10px 0' }}><span className="small muted">Add time:</span>{[30, 60, 120].map(m => <button key={m} className="btn sm" disabled={!to || +to.slice(0, 2) * 60 + +to.slice(3) + m > 1439} onClick={() => { const n = +to.slice(0, 2) * 60 + +to.slice(3) + m; setTo(`${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`); }}>+{m < 60 ? `${m} min` : `${m / 60} h`}</button>)}</div>
    <p className="small" style={{ marginBottom: 10, fontWeight: 600, color: total > 0 ? '#16845B' : 'var(--danger)' }}>{total > 0 ? `${long(total)}${diff ? ` (${diff > 0 ? '+' : '-'}${long(Math.abs(diff))})` : ''}` : 'The end must be after the start'}</p>
    {v.extraStatus === 'PENDING' && <p className="small" style={{ marginBottom: 10, color: '#B45309' }}>They asked for extra time until {fmtTime(v.extraTo)}. Any later end you save here answers that request.</p>}
    <textarea className="input" rows={2} placeholder="Note to the employee (optional)" value={note} onChange={e => setNote(e.target.value)} />
  </Modal>;
}

/** Admin cancels a visit, with a note. */
export function VisitCancel({ v, name, onClose, onDone }: { v: any; name: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await api(`/visits/${v.id}/cancel`, { method: 'POST', json: { note: note.trim() || undefined } }); toast('Visit cancelled. The employee is told.'); window.dispatchEvent(new Event('rva-devices')); onDone(); onClose(); } catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  return <Modal title="Cancel this client visit?" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Keep</button><button className="btn danger" disabled={busy} onClick={go}>Cancel visit</button></>}>
    <p style={{ marginBottom: 10 }}><b>{name}</b> at <b>{v.client}</b>, {fmtDate(v.date)} {fmtTime(v.fromAt)}–{fmtTime(v.toAt)}. {v.status === 'APPROVED' ? 'These hours stop counting as work and the day is counted again. A cancelled visit can not be opened again.' : 'A cancelled visit can not be opened again.'}</p>
    <textarea className="input" rows={2} placeholder="Note to the employee (optional)" value={note} onChange={e => setNote(e.target.value)} /></Modal>;
}
