'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, CalendarRange, CalendarDays, BarChart3, Search, Clock, MapPin, Fingerprint, Camera, DoorOpen, WifiOff, Square } from 'lucide-react';
import { api, fmtMin, fmtTime, liveMin, photoUrl, minH } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { Avatar, Badge, Empty, Field, Modal, useToast, EmpLink } from '@/components/ui';

const COL: Record<string, string> = { ARRIVED: '#2F7FC1', VERIFYING: '#7A5AF8', LEFT: '#C0782B', PRESENT: '#16845B', WORKING: '#16845B', LATE: '#E6A23C', HALF_DAY: '#E6A23C', ABSENT: '#DC5555', LEAVE: '#3B5FA8', WFH: '#1F6E8C', HOLIDAY: '#6A4BAA', OUT: '#77817A', NOT_IN: '#E5EAE6' };
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** Today status of one employee: ARRIVED / VERIFYING / LEFT (before check-in), WORKING / OUT (checked out) / NOT_IN / record status */
function stateOf(e: any): string {
  const r = e.record, p = e.presence;
  if (!r?.checkIn && p && ['ARRIVED', 'VERIFYING', 'LEFT'].includes(p.stage)) return p.stage;
  if (!r) return 'NOT_IN';
  const lastBreak = r.events?.filter((x: any) => x.type === 'BREAK_START' || x.type === 'BREAK_END').at(-1);
  if (r.checkIn && !r.checkOut) return lastBreak?.type === 'BREAK_START' ? (lastBreak.method === 'visit' ? 'VISIT' : lastBreak.source === 'geofence' ? 'AWAY' : 'BREAK') : 'WORKING';
  if (r.checkOut) return r.events?.filter((x: any) => x.type === 'EXTRA_IN' || x.type === 'EXTRA_OUT').at(-1)?.type === 'EXTRA_IN' ? 'EXTRA' : 'OUT';
  return r.status;
}
const VISIT = '#2F7FC1', BREAK = '#E6A23C';

/** Check-in = when they reached the office (main); the fingerprint / face / selfie confirmation can be later. */
function verifiedAt(r: any): { text: string; late: boolean } | null {
  const ev = r?.events?.find((x: any) => x.type === 'CHECK_IN');
  if (!ev) return null;
  if (ev.method === 'auto') return { text: 'Not verified', late: true };
  if (ev.offline || !ev.receivedAt) return null;
  return Math.abs(+new Date(ev.receivedAt) - +new Date(ev.at)) >= 60e3 ? { text: `Verified ${fmtTime(ev.receivedAt)}`, late: false } : null;
}

/** Left the office and not back yet: the time they left (becomes the check-out time if they do not return). */
const leftAt = (r: any) => {
  const b = r?.events?.filter((x: any) => x.type === 'BREAK_START' || x.type === 'BREAK_END').at(-1);
  return b?.type === 'BREAK_START' && b.source === 'geofence' ? b.at : null;
};

/** The day from check-in to check-out (or now): work green, break orange, approved client visit blue. */
function DayBar({ r, d }: { r: any; d: any }) {
  if (!r?.checkIn || !d?.segments?.length) return null;
  const a = +new Date(r.checkIn), b = r.checkOut ? +new Date(r.checkOut) : Date.now(), span = Math.max(1, b - a);
  return <div title="Work (green), break (orange), approved client visit (blue)" style={{ position: 'relative', height: 8, borderRadius: 4, background: '#16845B', overflow: 'hidden' }}>
    {d.segments.map((s: any, i: number) => { const x = Math.max(0, +new Date(s.from) - a), w = Math.max(0, Math.min(b, +new Date(s.to)) - Math.max(a, +new Date(s.from)));
      return w > 0 && <i key={i} title={`${s.kind === 'visit' ? 'Client visit' : 'Break'} ${fmtTime(s.from)}–${fmtTime(s.to)}`} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(x / span) * 100}%`, width: `${Math.max(1, (w / span) * 100)}%`, background: s.kind === 'visit' ? VISIT : BREAK }} />; })}
  </div>;
}

const sinceMin = (d?: string) => (d ? Math.max(0, Math.round((Date.now() - +new Date(d)) / 60000)) : 0);
const waitFor = (vm?: string) => (vm === 'SELFIE' ? 'selfie' : vm === 'BIOMETRIC' ? 'fingerprint / face' : 'fingerprint, face or selfie');

/** One line explaining where someone is before check-in, e.g. "Reached 9:12 · waiting for selfie (8 min)". */
function PresenceLine({ e }: { e: any }) {
  const p = e.presence, st = stateOf(e);
  if (!p || !['ARRIVED', 'VERIFYING', 'LEFT'].includes(st)) return null;
  const color = COL[st];
  const [Icon, text] = st === 'VERIFYING'
    ? [p.method === 'selfie' ? Camera : Fingerprint, p.method === 'selfie' ? `Taking selfie now · reached ${fmtTime(p.arrivedAt)}` : p.method === 'biometric' ? `Confirming fingerprint / face now · reached ${fmtTime(p.arrivedAt)}` : `Verifying now · reached ${fmtTime(p.arrivedAt)}`]
    : st === 'LEFT'
      ? [DoorOpen, `Came ${fmtTime(p.arrivedAt)}, left ${fmtTime(p.leftAt)} without checking in`]
      : [MapPin, `Reached ${fmtTime(p.arrivedAt)} · waiting for ${waitFor(e.shift?.verifyMethod)} (${fmtMin(sinceMin(p.arrivedAt)) === '–' ? 'just now' : fmtMin(sinceMin(p.arrivedAt))})`];
  return <div className="presence" style={{ borderColor: color + '55', background: color + '0F', color }}>
    <Icon size={14} style={{ flexShrink: 0 }} /><span>{text}{p.distanceM != null ? ` · ${Math.round(p.distanceM)} m` : ''}</span>{p.offline && <WifiOff size={13} style={{ marginLeft: 'auto', flexShrink: 0 }} aria-label="Sent later (no internet)" />}
  </div>;
}

const LABEL: Record<string, string> = { ARRIVED: 'Reached office', VERIFYING: 'Verifying', LEFT: 'Left office', WORKING: 'Working', BREAK: 'On break', AWAY: 'Left office (break)', VISIT: 'On client visit', EXTRA: 'Extra hours', OUT: 'Checked out', NOT_IN: 'Not checked in', LEAVE: 'On leave', WFH: 'Work from home (not checked in)', HOLIDAY: 'Holiday', ABSENT: 'Absent' };

export default function Tracking() {
  const [view, setView] = useState<'today' | 'week' | 'month' | 'year'>('today');
  const [ym, setYm] = useState(todayIST().slice(0, 7)); // month shown in the Month view
  return (<>
    <div className="page-head">
      <div><h1>Live Attendance</h1><div className="muted small row" style={{ gap: 6 }}><span className="pulse" />Updates automatically</div></div>
      <div className="tabs"><button className={view === 'today' ? 'on' : ''} onClick={() => setView('today')}><span className="row" style={{ gap: 5 }}><LayoutGrid size={14} />Today</span></button><button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}><span className="row" style={{ gap: 5 }}><CalendarRange size={14} />Week</span></button><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}><span className="row" style={{ gap: 5 }}><CalendarDays size={14} />Month</span></button><button className={view === 'year' ? 'on' : ''} onClick={() => setView('year')}><span className="row" style={{ gap: 5 }}><BarChart3 size={14} />Year</span></button></div>
    </div>
    {view === 'today' ? <Today /> : view === 'week' ? <Week /> : view === 'month' ? <Month ym={ym} setYm={setYm} /> : <Year onMonth={m => { setYm(m); setView('month'); }} />}
  </>);
}

function Today() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState(''); const [dep, setDep] = useState(''); const [f, setF] = useState('all');
  const [sel, setSel] = useState<any>(null); const [stop, setStop] = useState<any>(null); const [out, setOut] = useState<any>(null); const [, tick] = useState(0);
  const { subscribe } = useLive();
  const load = () => api('/attendance/live').then(setRows);
  useEffect(() => { load(); const off = subscribe(ev => ev === 'attendance' && load()); const t = setInterval(() => tick(x => x + 1), 30000); return () => { off(); clearInterval(t); }; }, []);
  const deps = useMemo(() => [...new Map((rows || []).filter(e => e.department).map(e => [e.department.id, e.department.name])).entries()], [rows]);
  const count = (s: string[]) => rows?.filter(e => s.includes(stateOf(e))).length ?? 0;
  const late = rows?.filter(e => e.record?.lateMinutes > 0).length ?? 0;
  const groups: [string, string, string[] | null][] = [['all', 'All employees', null], ['arrived', 'At office, not checked in', ['ARRIVED', 'VERIFYING']], ['in', 'Working now', ['WORKING', 'BREAK', 'AWAY', 'VISIT', 'EXTRA']], ['late', 'Late today', null], ['out', 'Checked out', ['OUT']], ['none', 'Not checked in', ['NOT_IN', 'ABSENT', 'LEFT']]];
  const shown = (rows || []).filter(e => {
    if (q && !`${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (dep && e.department?.id !== dep) return false;
    if (f === 'late') return e.record?.lateMinutes > 0;
    const g = groups.find(x => x[0] === f)?.[2]; return !g || g.includes(stateOf(e));
  });
  return (<>
    <div className="track-sum">{groups.map(([k, l, s]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}><div className="muted small">{l}</div><div className="n">{k === 'all' ? rows?.length ?? '–' : k === 'late' ? late : count(s!)}</div></button>)}</div>
    <div className="filters">
      <div style={{ position: 'relative', minWidth: 240 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search name or ID" value={q} onChange={e => setQ(e.target.value)} /></div>
      <select className="input" value={dep} onChange={e => setDep(e.target.value)}><option value="">All departments</option>{deps.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
    </div>
    {!rows ? <div className="emp-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="emp-card"><div className="sk" style={{ width: '60%' }} /><div className="sk" /><div className="sk" style={{ width: '40%' }} /></div>)}</div>
      : shown.length === 0 ? <div className="card"><Empty text="No employees match" /></div>
      : <div className="emp-grid">{shown.map(e => <EmpCard key={e.id} e={e} onClick={() => setSel(e)} onStop={() => setStop(e)} onCheckout={() => setOut(e)} />)}</div>}
    {sel && <Detail e={rows!.find(x => x.id === sel.id) || sel} onClose={() => setSel(null)} onStop={() => setStop(rows!.find(x => x.id === sel.id) || sel)} />}
    {out && <AdminCheckout e={out} onClose={() => setOut(null)} onDone={() => { setOut(null); load(); }} />}
    {stop && <StopExtra e={stop} onClose={() => setStop(null)} onDone={() => { setStop(null); load(); }} />}
  </>);
}

function EmpCard({ e, onClick, onStop, onCheckout }: { e: any; onClick: () => void; onStop: () => void; onCheckout: () => void }) {
  const st = stateOf(e), r = e.record, d = e.day, worked = d?.workMinutes ?? liveMin(r), target = d?.targetMinutes || e.shift?.minWorkMinutes || 480;
  const color = st === 'BREAK' || st === 'AWAY' ? '#E6A23C' : st === 'VISIT' ? '#2F7FC1' : st === 'EXTRA' ? '#7A5AF8' : COL[st] || COL[r?.status] || COL.NOT_IN;
  const pct = Math.min(100, Math.round((worked / target) * 100));
  const vf = verifiedAt(r), left = leftAt(r);
  return (
    <div className="emp-card" style={{ borderTopColor: color }} onClick={onClick}>
      <div className="row"><Avatar name={e.name} src={e.photoUrl} /><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><EmpLink id={e.id} name={e.name} /></div><div className="small muted">{e.employeeCode}{e.department ? ` · ${e.department.name}` : ''}</div></div>
        <span className="badge" style={{ background: color + '1A', color: st === 'NOT_IN' ? 'var(--muted)' : color }}>{['WORKING', 'BREAK', 'AWAY', 'VISIT', 'EXTRA', 'ARRIVED', 'VERIFYING'].includes(st) && <span className="pulse" style={{ background: color, marginRight: 2 }} />}{LABEL[st] || st}</span></div>
      <PresenceLine e={e} />
      {st === 'EXTRA' && <ExtraLine e={e} onStop={onStop} />}
      {['WORKING', 'BREAK', 'AWAY', 'VISIT'].includes(st) && afterShift(e) && <CheckoutLine e={e} onCheckout={onCheckout} />}
      <div className="times"><div><span>Check-in</span><b>{fmtTime(r?.checkIn)}</b>{vf && <small style={{ display: 'block', fontSize: 11, color: vf.late ? 'var(--danger)' : 'var(--muted)' }}>{vf.text}</small>}</div>
        <div><span>Check-out</span>{r?.checkOut ? <b>{fmtTime(r.checkOut)}</b> : left ? <b style={{ color: st === 'VISIT' ? VISIT : BREAK }} title="Left the office. If they do not come back, this is the check-out time.">Left {fmtTime(left)}</b> : <b>–</b>}</div>
        <div><span>Worked</span><b>{fmtMin(worked)}</b></div></div>
      <DayBar r={r} d={d} />
      {(d || r?.wfh) && <div className="row small" style={{ gap: 8, flexWrap: 'wrap' }}>
        {r?.wfh && <span className="badge b-WFH">Work from home</span>}
        {d && <span title="Break used / allowed" style={{ color: d.extraBreakMinutes ? 'var(--danger)' : undefined }}>Break {d.breakMinutes}/{d.breakAllowed}m{d.extraBreakMinutes ? ` (+${d.extraBreakMinutes})` : ''}</span>}
        {d && d.exitCount > 0 && <span title="Times out of the office area">Out {d.exitCount}× · {d.exitMinutes}m</span>}
        {d?.visitMinutes > 0 && <span style={{ color: VISIT }} title="Approved client visit time (counted as work)">Client visit {d.visitMinutes}m</span>}
      </div>}
      <div><div className="bar"><i style={{ width: `${pct}%`, background: pct >= 100 ? 'var(--primary-dark)' : color === COL.NOT_IN ? 'var(--border)' : color }} /></div>
        <div className="row small muted" style={{ justifyContent: 'space-between', marginTop: 4 }}><span>{pct}% of {fmtMin(target)}</span>{r?.lateMinutes > 0 ? <span style={{ color: '#9A6516' }}>Late {r.lateMinutes}m</span> : <span>{e.shift ? `${e.shift.startTime}–${e.shift.endTime}` : 'No shift'}</span>}</div></div>
    </div>
  );
}

/** Past today's shift end (office time). */
function afterShift(e: any) {
  const end = e.shift?.endTime; if (!end) return false;
  const now = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 16);
  return now >= end;
}

/** Still checked in after the shift: the admin can check them out (e.g. the phone did not report leaving). */
function CheckoutLine({ e, onCheckout }: { e: any; onCheckout: () => void }) {
  const c = '#C0782B';
  const seen = e.presence?.zoneAt;
  return <div className="presence" style={{ borderColor: c + '55', background: c + '0F', color: c }} onClick={ev => ev.stopPropagation()}>
    <Clock size={14} style={{ flexShrink: 0 }} />
    <span>Still checked in after the shift{seen ? ` · phone last reported ${fmtTime(seen)}` : ''}</span>
    <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={onCheckout} title="Check out now or at a chosen time"><DoorOpen size={12} />Check out</button>
  </div>;
}

/** Admin checks someone out at a chosen time (default: the time they left, or the shift end). Recorded as manual. */
function AdminCheckout({ e, onClose, onDone }: { e: any; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const left = leftAt(e.record);
  const hhmm = (d: string) => new Date(+new Date(d) + 5.5 * 3600e3).toISOString().slice(11, 16);
  const [time, setTime] = useState(left ? hhmm(left) : e.shift?.endTime || hhmm(new Date().toISOString()));
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const day = e.record.date.slice(0, 10);
      await api('/attendance/manual', { method: 'POST', json: { employeeId: e.id, type: 'CHECK_OUT', at: new Date(`${day}T${time}:00+05:30`).toISOString() } });
      toast(`${e.name} checked out at ${time}`); onDone();
    } catch (err: any) { toast(err.message, true); } finally { setBusy(false); }
  }
  return <Modal title={`Check out ${e.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!time || busy} onClick={save}>Check out</button></>}>
    <div className="form">
      <p className="small full">Checked in {fmtTime(e.record?.checkIn)}.{left ? ` Phone reported leaving at ${fmtTime(left)}.` : e.presence?.zoneAt ? ` Phone last reported ${fmtTime(e.presence.zoneAt)}.` : ''} Choose when they left; worked hours are counted until then. Recorded as a manual check-out.</p>
      <Field label="Check-out time"><input className="input" type="time" value={time} onChange={ev => setTime(ev.target.value)} /></Field>
    </div>
  </Modal>;
}

/** Extra hours running: since when, last time the phone was seen in the office, and a Stop button for the admin. */
function ExtraLine({ e, onStop }: { e: any; onStop: () => void }) {
  const start = e.record?.events?.filter((x: any) => x.type === 'EXTRA_IN').at(-1)?.at;
  const seen = e.presence?.zoneAt && start && +new Date(e.presence.zoneAt) >= +new Date(start) ? e.presence.zoneAt : null;
  const quiet = seen ? sinceMin(seen) : sinceMin(start);
  const c = '#7A5AF8';
  return <div className="presence" style={{ borderColor: c + '55', background: c + '0F', color: c }} onClick={ev => ev.stopPropagation()}>
    <Clock size={14} style={{ flexShrink: 0 }} />
    <span>Since {fmtTime(start)} · {seen ? `last seen in office ${fmtTime(seen)}` : 'no location since it started'}{quiet >= 30 ? ' (ends automatically)' : ''}</span>
    <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={onStop} title="Stop additional hours"><Square size={12} />Stop</button>
  </div>;
}

/** Admin stops running additional hours: pick the end time (default: last seen in the office) or don't count them. */
function StopExtra({ e, onClose, onDone }: { e: any; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [x, setX] = useState<any>(undefined); const [mode, setMode] = useState<'count' | 'none'>('count'); const [time, setTime] = useState('');
  const hhmm = (d: string) => new Date(+new Date(d) + 5.5 * 3600e3).toISOString().slice(11, 16);
  useEffect(() => { api(`/attendance/extra/${e.record.id}`).then(v => { setX(v); if (v) setTime(hhmm(v.lastInside)); }).catch(() => setX(null)); }, []);
  async function save() {
    try {
      const day = new Date(+new Date(x.start) + 5.5 * 3600e3).toISOString().slice(0, 10);
      await api(`/attendance/extra/${e.record.id}/stop`, { method: 'POST', json: mode === 'none' ? { count: false } : { at: new Date(`${day}T${time}:00+05:30`).toISOString() } });
      toast('Additional hours stopped'); onDone();
    } catch (err: any) { toast(err.message, true); }
  }
  return <Modal title={`Stop additional hours: ${e.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!x || (mode === 'count' && !time)} onClick={save}>Stop</button></>}>
    {x === undefined ? <div className="sk" /> : !x ? <p>Additional hours are not running any more.</p> : <div className="form">
      <p className="small">Started {fmtTime(x.start)}. {x.leftAt ? `Phone reported leaving the office at ${fmtTime(x.leftAt)}.` : `Last seen in the office ${fmtTime(x.lastInside)}.`}</p>
      <label className="row small"><input type="radio" checked={mode === 'count'} onChange={() => setMode('count')} />Count until</label>
      {mode === 'count' && <Field label="End time"><input className="input" type="time" value={time} onChange={ev => setTime(ev.target.value)} /></Field>}
      <label className="row small"><input type="radio" checked={mode === 'none'} onChange={() => setMode('none')} />Don't count these additional hours</label>
    </div>}
  </Modal>;
}

function Detail({ e, onClose, onStop }: { e: any; onClose: () => void; onStop: () => void }) {
  const r = e.record; const evs = r?.events || [];
  return <Modal title={e.name} onClose={onClose}>
    <div className="row" style={{ marginBottom: 12 }}><Avatar name={e.name} src={e.photoUrl} /><div><div style={{ fontWeight: 600 }}>{e.employeeCode} · {e.designation || 'Employee'}</div><div className="small muted row" style={{ gap: 10 }}><span className="row" style={{ gap: 3 }}><MapPin size={12} />{e.office || 'No office'}</span><span className="row" style={{ gap: 3 }}><Clock size={12} />{e.shift ? `${e.shift.startTime}–${e.shift.endTime}` : 'No shift'}</span></div></div></div>
    <div className="grid g3" style={{ marginBottom: 14 }}>{[['Check-in (reached office)', fmtTime(r?.checkIn)], ['Verified', verifiedAt(r)?.text.replace('Verified ', '') || (r?.checkIn ? fmtTime(r.checkIn) : '–')], ['Check-out', r?.checkOut ? fmtTime(r.checkOut) : leftAt(r) ? `Left ${fmtTime(leftAt(r))}` : '–'], ['Client visit', fmtMin(e.day?.visitMinutes)], ['Worked', minH(e.day?.workMinutes ?? liveMin(r))], ['Break', e.day ? `${fmtMin(e.day.breakMinutes)} of ${fmtMin(e.day.breakAllowed)}${e.day.breakPaid ? '' : ' (unpaid)'}` : fmtMin(r?.breakMinutes)], ['Extra break', fmtMin(e.day?.extraBreakMinutes)], ['Went out', e.day ? `${e.day.exitCount} times · ${fmtMin(e.day.exitMinutes)}` : '–'], ['Work from home', r?.wfh ? 'Yes' : 'No'], ['Late', minH(r?.lateMinutes)], ['Status', LABEL[stateOf(e)] || stateOf(e)]].map(([l, v]) => <div key={l} className="card" style={{ padding: 10 }}><div className="small muted">{l}</div><b>{v}</b></div>)}</div>
    <div style={{ marginBottom: 12 }}><PresenceLine e={e} />{stateOf(e) === 'EXTRA' && <ExtraLine e={e} onStop={onStop} />}</div>
    {e.day?.segments?.length > 0 && <div style={{ marginBottom: 14 }}><DayBar r={r} d={e.day} /><div className="row small muted" style={{ gap: 12, marginTop: 4 }}><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#16845B', marginRight: 4 }} />Work</span><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: BREAK, marginRight: 4 }} />Break</span><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: VISIT, marginRight: 4 }} />Client visit</span></div></div>}
    {e.day?.exits?.length > 0 && <><h3 style={{ marginBottom: 8 }}>Out of the office</h3>
      <div className="table-wrap" style={{ marginBottom: 14 }}><table><thead><tr><th>Left</th><th>Back</th><th>Time out</th><th></th></tr></thead><tbody>
        {e.day.exits.map((x: any, i: number) => { const v = x.visitMinutes > 0; return <tr key={i} style={{ boxShadow: `inset 3px 0 0 ${v ? VISIT : BREAK}` }}><td>{fmtTime(x.out)}</td><td>{x.back ? fmtTime(x.back) : <span className="badge b-LATE">Still out</span>}</td><td>{fmtMin(x.minutes)}</td><td className="small"><span className="badge" style={{ background: (v ? VISIT : BREAK) + '1A', color: v ? VISIT : '#9A6516' }}>{v ? `Client visit (approved) · ${fmtMin(x.visitMinutes)}` : x.visit ? 'Client visit (not approved yet) · break' : 'Break'}</span></td></tr>; })}
      </tbody></table></div></>}
    <h3 style={{ marginBottom: 8 }}>Today's timeline</h3>
    {evs.length ? <div className="timeline">{evs.map((v: any) => <div key={v.id} className="t"><div className="row" style={{ justifyContent: 'space-between' }}><b className="small">{v.type.replace('_', ' ').toLowerCase().replace(/^\w/, (c: string) => c.toUpperCase())}</b><span className="small">{fmtTime(v.at)}</span></div>
      <div className="row small muted" style={{ gap: 8 }}><Badge v={v.verify} />{v.method && <span className="badge">{({ biometric: 'Fingerprint/Face', selfie: 'Selfie', manual: 'Manual', auto: 'Automatic', outside: 'Stopped outside the office (counted until they left)', not_stopped: 'Not stopped: not counted', lost: 'Left the office', end_time: 'Stopped at the end time', no_location: 'No location for 30 min: counted until last seen in the office', admin: 'Stopped by admin', admin_not_counted: 'Stopped by admin: not counted' } as any)[v.method]}{v.method === 'auto' ? (v.type === 'CHECK_IN' ? ' · did not confirm (not verified)' : v.source === 'system' ? ' · did not check out' : ' · left office') : ''}</span>}{v.distanceM != null && <span>{Math.round(v.distanceM)} m from office</span>}{v.wifi && <span className="badge" title={v.wifi === 'bssid' ? 'Phone was on an office WiFi router' : 'Came from the office internet'}>Office WiFi</span>}{v.offline && <span className="badge row" style={{ gap: 3 }} title="Recorded without internet and sent when the phone came back online"><WifiOff size={11} />Offline · synced {fmtTime(v.receivedAt)}</span>}</div>
      {v.photo && !v.photo.deleted && <img src={photoUrl(v.photo.id)} alt="" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 6, marginTop: 6, border: '1px solid var(--border)' }} />}</div>)}</div>
      : <Empty text="No activity today" />}
    <a className="btn" style={{ marginTop: 14 }} href={`/calendar?employee=${e.id}`}>Open full calendar</a>
  </Modal>;
}

function Week() {
  const monday = (d: string) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const [start, setStart] = useState(monday(todayIST()));
  const [q, setQ] = useState('');
  const { data, loading, reload } = useApi<any>(`/attendance/week?start=${start}`, [start]);
  const { tick } = useLive(); useEffect(() => { if (tick) reload(); }, [tick]);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d; });
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const shift = (n: number) => { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n * 7); setStart(key(d)); };
  const today = todayIST();
  const hol = new Set((data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const emps = (data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase()));
  const cell = (e: any, d: Date) => {
    const k = key(d), r = e.records.find((x: any) => x.date.slice(0, 10) === k);
    if (r) { const st = r.checkIn && !r.checkOut && k === today ? 'WORKING' : r.status; return { st, r }; }
    if (hol.has(k)) return { st: 'HOLIDAY' };
    if (e.weeklyOffDays.includes(d.getUTCDay())) return { st: 'OFF' };
    if (k > today || k < '2026-12-16') return { st: 'FUTURE' }; // nothing before the fresh start (16 Dec 2026)
    return { st: k === today ? 'NOT_IN' : 'ABSENT' };
  };
  const totals = days.map(d => (data?.employees || []).filter((e: any) => { const c = cell(e, d); return c.r?.checkIn; }).length);
  return (<>
    <div className="filters" style={{ justifyContent: 'space-between' }}>
      <div className="row"><button className="icon-btn" onClick={() => shift(-1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 200, textAlign: 'center' }}>{days[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })} – {days[6].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</b><button className="icon-btn" onClick={() => shift(1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setStart(monday(today))}>This week</button></div>
      <div style={{ position: 'relative', minWidth: 220 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search employee" value={q} onChange={e => setQ(e.target.value)} /></div>
    </div>
    <div className="table-wrap week"><table>
      <thead><tr><th style={{ minWidth: 200 }}>Employee</th>{days.map((d, i) => <th key={i} style={key(d) === today ? { color: 'var(--primary-dark)', background: 'var(--primary-light)' } : undefined}>{d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })}<div className="small muted" style={{ fontWeight: 400 }}>{data ? `${totals[i]} present` : ''}</div></th>)}<th>Total</th><th>Days</th><th>Late</th></tr></thead>
      <tbody>{loading && !data ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={11}><div className="sk" /></td></tr>)
        : emps.length ? emps.map((e: any) => {
          const recs = e.records; const total = recs.reduce((s: number, r: any) => s + (r.checkOut ? r.workMinutes : r.checkIn && r.date.slice(0, 10) === today ? Math.round((Date.now() - +new Date(r.checkIn)) / 60000) : 0), 0);
          return <tr key={e.id}><td><div className="row"><Avatar name={e.name} src={e.photoUrl} /><div><div style={{ fontWeight: 500 }}><EmpLink id={e.id} name={e.name} /></div><div className="small muted">{e.employeeCode}{e.department ? ` · ${e.department}` : ''}</div></div></div></td>
            {days.map((d, i) => { const c = cell(e, d); const color = COL[c.st] || '#E5EAE6';
              return <td key={i} className="cell">{c.st === 'FUTURE' ? <div className="wk" style={{ background: 'none' }}>&nbsp;</div>
                : c.st === 'OFF' ? <div className="wk muted">Week off</div>
                : <div className="wk" style={{ borderLeftColor: color, background: color + '14' }}><b style={{ color: c.st === 'NOT_IN' ? 'var(--muted)' : color }}>{LABEL[c.st] && !c.r ? LABEL[c.st] : (c.st === 'WORKING' ? 'Working' : c.st.replace('_', ' ').toLowerCase().replace(/^\w/, (x: string) => x.toUpperCase()))}</b>{c.r?.checkIn && <span>{fmtTime(c.r.checkIn)}–{c.r.checkOut ? fmtTime(c.r.checkOut) : '…'}</span>}{c.r?.checkIn && <div>{fmtMin(c.r.checkOut ? c.r.workMinutes : liveMin(c.r))}</div>}</div>}</td>; })}
            <td><b>{fmtMin(total)}</b><div className="bar" style={{ width: 70, marginTop: 4 }}><i style={{ width: `${Math.min(100, total / (e.minWorkMinutes * (7 - e.weeklyOffDays.length)) * 100)}%` }} /></div></td>
            <td>{recs.filter((r: any) => r.checkIn).length}</td><td>{recs.filter((r: any) => r.lateMinutes > 0).length || '–'}</td></tr>;
        }) : <tr><td colSpan={11}><Empty text="No employees" /></td></tr>}</tbody>
    </table></div>
    <div className="legend" style={{ marginTop: 10 }}>{['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'HOLIDAY'].map(s => <Badge key={s} v={s} />)}</div>
  </>);
}

const START = '2026-12-16'; // attendance starts here; earlier days are empty
const STAT: Record<string, [string, string]> = { PRESENT: ['P', '#16845B'], WORKING: ['W', '#16845B'], LATE: ['L', '#E6A23C'], HALF_DAY: ['H', '#E6A23C'], ABSENT: ['A', '#DC5555'], LEAVE: ['Lv', '#3B5FA8'], WFH: ['WFH', '#1F6E8C'], HOLIDAY: ['Hol', '#6A4BAA'], OFF: ['–', '#B9C2BC'] };

/** Status of one employee on one day for the month / year grids. */
function dayState(e: any, k: string, dow: number, hol: Set<string>, rec: any, today: string) {
  if (rec) return rec.checkIn && !rec.checkOut && k === today ? 'WORKING' : rec.wfh && rec.status !== 'WFH' && rec.checkIn ? 'WFH' : rec.status;
  if (hol.has(k)) return 'HOLIDAY';
  if (e.weeklyOffDays.includes(dow)) return 'OFF';
  if (k > today || k < START) return '';
  return k === today ? '' : 'ABSENT';
}

/** Month view: one row per employee, one coloured cell per day, with month totals. */
function Month({ ym, setYm }: { ym: string; setYm: (m: string) => void }) {
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${ym}-01`, to = `${ym}-${String(n).padStart(2, '0')}`;
  const { data, loading } = useApi<any>(`/attendance/range?from=${from}&to=${to}`, [from, to]);
  const [q, setQ] = useState('');
  const today = todayIST();
  const hol = new Set<string>((data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const days = Array.from({ length: n }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`; return { k, d: i + 1, dow: new Date(k + 'T00:00:00Z').getUTCDay() }; });
  const emps = (data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase()));
  const step = (k: number) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); setYm(d.toISOString().slice(0, 7)); };
  return <>
    <div className="filters" style={{ justifyContent: 'space-between' }}>
      <div className="row"><button className="icon-btn" onClick={() => step(-1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 150, textAlign: 'center' }}>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button className="icon-btn" onClick={() => step(1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setYm(today.slice(0, 7))}>This month</button></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{Object.entries(STAT).filter(([k]) => k !== 'WORKING').map(([k, [t, c]]) => <span key={k} className="small row" style={{ gap: 3 }}><i style={{ display: 'inline-block', minWidth: 18, padding: '0 3px', borderRadius: 3, background: c + '22', color: c, fontStyle: 'normal', fontWeight: 600, fontSize: 10, textAlign: 'center' }}>{t}</i>{({ PRESENT: 'Present', LATE: 'Late', HALF_DAY: 'Half day', ABSENT: 'Absent', LEAVE: 'Leave', WFH: 'WFH', HOLIDAY: 'Holiday', OFF: 'Week off' } as any)[k]}</span>)}
        <div style={{ position: 'relative', minWidth: 200 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search employee" value={q} onChange={e => setQ(e.target.value)} /></div></div>
    </div>
    <div className="table-wrap"><table style={{ fontSize: 11 }}>
      <thead><tr><th style={{ minWidth: 170, position: 'sticky', left: 0, background: 'var(--card, #fff)' }}>Employee</th>{days.map(x => <th key={x.k} style={{ padding: '4px 2px', textAlign: 'center', minWidth: 26, ...(x.k === today ? { color: 'var(--primary-dark)', background: 'var(--primary-light)' } : {}) }}>{x.d}<div className="muted" style={{ fontWeight: 400, fontSize: 9 }}>{'SMTWTFS'[x.dow]}</div></th>)}<th>Present</th><th>Absent</th><th>Leave</th><th>Late</th><th>Hours</th></tr></thead>
      <tbody>{loading && !data ? <tr><td colSpan={n + 6}><div className="sk" /></td></tr> : emps.length ? emps.map((e: any) => {
        const rec = new Map<string, any>(e.records.map((r: any) => [r.date.slice(0, 10), r]));
        const st = days.map(x => dayState(e, x.k, x.dow, hol, rec.get(x.k), today));
        const c = (f: (s: string) => boolean) => st.filter(f).length;
        const mins = e.records.reduce((a: number, r: any) => a + (r.workMinutes || 0), 0);
        return <tr key={e.id}><td style={{ position: 'sticky', left: 0, background: 'var(--card, #fff)' }}><EmpLink id={e.id} name={e.name} /> <span className="muted">{e.employeeCode}</span></td>
          {days.map((x, i) => { const sv = st[i], v = STAT[sv]; const r = rec.get(x.k); return <td key={x.k} style={{ padding: 2, textAlign: 'center' }} title={`${x.k}${sv ? ' · ' + sv.replace('_', ' ').toLowerCase() : ''}${r?.workMinutes ? ' · ' + fmtMin(r.workMinutes) : ''}${r?.lateMinutes ? ' · late ' + r.lateMinutes + 'm' : ''}`}>{v ? <span style={{ display: 'block', borderRadius: 3, background: v[1] + '22', color: v[1], fontWeight: 600, fontSize: 9.5, lineHeight: '20px' }}>{v[0]}</span> : <span className="muted">·</span>}</td>; })}
          <td><b>{c(s => ['PRESENT', 'LATE', 'HALF_DAY', 'WORKING', 'WFH'].includes(s))}</b></td><td style={{ color: c(s => s === 'ABSENT') ? 'var(--danger)' : undefined }}>{c(s => s === 'ABSENT')}</td><td>{c(s => s === 'LEAVE')}</td><td>{c(s => s === 'LATE')}</td><td>{fmtMin(mins)}</td></tr>;
      }) : <tr><td colSpan={n + 6}><Empty text="No employees" /></td></tr>}</tbody></table></div>
    <p className="small muted" style={{ marginTop: 6 }}>Hover a day for its hours. Days before 16 Dec 2026 are empty (attendance started then).</p>
  </>;
}

/** Year view: one row per employee, days present and hours for each month. Click a month to open it. */
function Year({ onMonth }: { onMonth: (ym: string) => void }) {
  const [y, setY] = useState(+todayIST().slice(0, 4));
  const { data, loading } = useApi<any>(`/attendance/range?from=${y}-01-01&to=${y}-12-31`, [y]);
  const [q, setQ] = useState('');
  const today = todayIST();
  const hol = new Set<string>((data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const emps = (data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase()));
  const monthStats = (e: any, mi: number) => {
    const n = new Date(Date.UTC(y, mi + 1, 0)).getUTCDate(), rec = new Map<string, any>(e.records.map((r: any) => [r.date.slice(0, 10), r]));
    let p = 0, a = 0, lv = 0, mins = 0;
    for (let d = 1; d <= n; d++) {
      const k = `${y}-${String(mi + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, r = rec.get(k);
      const s = dayState(e, k, new Date(k + 'T00:00:00Z').getUTCDay(), hol, r, today);
      if (['PRESENT', 'LATE', 'HALF_DAY', 'WORKING', 'WFH'].includes(s)) p++; else if (s === 'ABSENT') a++; else if (s === 'LEAVE') lv++;
      mins += r?.workMinutes || 0;
    }
    return { p, a, lv, mins };
  };
  return <>
    <div className="filters" style={{ justifyContent: 'space-between' }}>
      <div className="row"><button className="icon-btn" onClick={() => setY(y - 1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 80, textAlign: 'center' }}>{y}</b><button className="icon-btn" onClick={() => setY(y + 1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setY(+today.slice(0, 4))}>This year</button></div>
      <div style={{ position: 'relative', minWidth: 220 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search employee" value={q} onChange={e => setQ(e.target.value)} /></div>
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th style={{ minWidth: 180 }}>Employee</th>{MON.map((mo, i) => <th key={mo} style={{ textAlign: 'center', cursor: 'pointer' }} title={`Open ${mo} ${y}`} onClick={() => onMonth(`${y}-${String(i + 1).padStart(2, '0')}`)}>{mo}</th>)}<th>Present</th><th>Absent</th><th>Leave</th><th>Hours</th></tr></thead>
      <tbody>{loading && !data ? <tr><td colSpan={17}><div className="sk" /></td></tr> : emps.length ? emps.map((e: any) => {
        const ms = MON.map((_, i) => monthStats(e, i)); const t = ms.reduce((a, x) => ({ p: a.p + x.p, a: a.a + x.a, lv: a.lv + x.lv, mins: a.mins + x.mins }), { p: 0, a: 0, lv: 0, mins: 0 });
        return <tr key={e.id}><td><EmpLink id={e.id} name={e.name} /> <span className="muted small">{e.employeeCode}</span></td>
          {ms.map((x, i) => <td key={i} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => onMonth(`${y}-${String(i + 1).padStart(2, '0')}`)} title={`${MON[i]}: ${x.p} present, ${x.a} absent, ${x.lv} leave, ${fmtMin(x.mins)}`}>{x.p || x.a || x.lv ? <><b style={{ color: '#16845B' }}>{x.p}</b>{x.a ? <span style={{ color: 'var(--danger)' }}> /{x.a}</span> : null}<div className="muted" style={{ fontSize: 10 }}>{x.mins ? fmtMin(x.mins) : ''}</div></> : <span className="muted">·</span>}</td>)}
          <td><b>{t.p}</b></td><td style={{ color: t.a ? 'var(--danger)' : undefined }}>{t.a}</td><td>{t.lv}</td><td>{fmtMin(t.mins)}</td></tr>;
      }) : <tr><td colSpan={17}><Empty text="No employees" /></td></tr>}</tbody></table></div>
    <p className="small muted" style={{ marginTop: 6 }}>Each month: <b style={{ color: '#16845B' }}>days present</b> <span style={{ color: 'var(--danger)' }}>/ days absent</span> and hours worked. Click a month to see it day by day.</p>
  </>;
}
