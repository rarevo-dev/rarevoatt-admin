'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, CalendarRange, CalendarDays, BarChart3, Search, Clock, MapPin, Fingerprint, Camera, DoorOpen, WifiOff, Square, ShieldAlert } from 'lucide-react';
import { api, fmtMin, fmtTime, liveMin, photoUrl, minH } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { Avatar, Badge, Empty, Field, Modal, useToast, EmpLink } from '@/components/ui';
import { MonthGrid, YearGrid } from '@/components/attendance-grids';
import { Review, Sessions } from '@/components/review';
import { NowStatus } from '@/components/now-status';

const COL: Record<string, string> = { ARRIVED: '#2F7FC1', VERIFYING: '#7A5AF8', LEFT: '#C0782B', PRESENT: '#16845B', WORKING: '#16845B', LATE: '#E6A23C', HALF_DAY: '#E6A23C', ABSENT: '#DC5555', LEAVE: '#3B5FA8', WFH: '#1F6E8C', HOLIDAY: '#6A4BAA', OUT: '#6A4BAA', NOT_IN: '#E5EAE6' };
/** Colours of the count boxes on top, matching the cards they filter. */
const SUM_COL: Record<string, string> = { all: '#0F766E', arrived: '#2F7FC1', in: '#16845B', client: '#1AA3C9', away: '#E6A23C', late: '#DC5555', leave: '#3B5FA8', out: '#6A4BAA', none: '#8A958E' };
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** Today status of one employee: ARRIVED / VERIFYING / LEFT (before check-in), WORKING / OUT (checked out) / NOT_IN / record status */
function stateOf(e: any): string {
  const r = e.record, p = e.presence;
  if (!r?.checkIn && p && ['ARRIVED', 'VERIFYING', 'LEFT'].includes(p.stage)) return p.stage;
  if (!r) return 'NOT_IN';
  if (e.now) return { OFFICE: 'WORKING', VISIT: 'VISIT', VISIT_WAITING: 'VISIT_WAITING', BREAK: 'BREAK', OUT: 'AWAY', EXTRA: 'EXTRA', CHECKED_OUT: 'OUT' }[e.now.state as string] || 'WORKING';
  const lastBreak = r.events?.filter((x: any) => x.type === 'BREAK_START' || x.type === 'BREAK_END').at(-1);
  if (r.checkIn && !r.checkOut) return lastBreak?.type === 'BREAK_START' ? (lastBreak.method === 'visit' ? 'VISIT' : lastBreak.source === 'geofence' ? 'AWAY' : 'BREAK') : 'WORKING';
  if (r.checkOut) return r.events?.filter((x: any) => x.type === 'EXTRA_IN' || x.type === 'EXTRA_OUT').at(-1)?.type === 'EXTRA_IN' ? 'EXTRA' : 'OUT';
  return r.status;
}
const VISIT = '#1AA3C9', BREAK = '#E6A23C';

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

const LABEL: Record<string, string> = { ARRIVED: 'Reached office', VERIFYING: 'Verifying', LEFT: 'Left office', WORKING: 'Working', BREAK: 'On break', AWAY: 'Out of office', VISIT: 'At client', VISIT_WAITING: 'To approve', EXTRA: 'Extra hours', OUT: 'Checked out', NOT_IN: 'Not checked in', LEAVE: 'On leave', WFH: 'Work from home (not checked in)', HOLIDAY: 'Holiday', ABSENT: 'Absent' };

export default function Tracking() {
  const [view, setView] = useState<'today' | 'week' | 'month' | 'year' | 'review'>('today');
  const [ym, setYm] = useState(todayIST().slice(0, 7)); // month shown in the Month view
  return (<>
    <div className="page-head">
      <div><h1>Live Attendance</h1><div className="muted small row" style={{ gap: 6 }}><span className="pulse" />Updates automatically</div></div>
      <div className="tabs"><button className={view === 'review' ? 'on' : ''} onClick={() => setView('review')}><span className="row" style={{ gap: 5 }}><ShieldAlert size={14} />To check</span></button><button className={view === 'today' ? 'on' : ''} onClick={() => setView('today')}><span className="row" style={{ gap: 5 }}><LayoutGrid size={14} />Today</span></button><button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}><span className="row" style={{ gap: 5 }}><CalendarRange size={14} />Week</span></button><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}><span className="row" style={{ gap: 5 }}><CalendarDays size={14} />Month</span></button><button className={view === 'year' ? 'on' : ''} onClick={() => setView('year')}><span className="row" style={{ gap: 5 }}><BarChart3 size={14} />Year</span></button></div>
    </div>
    {view === 'review' ? <Review /> : view === 'today' ? <Today onReview={() => setView('review')} /> : view === 'week' ? <Week /> : view === 'month' ? <MonthGrid ym={ym} setYm={setYm} /> : <YearGrid onMonth={m => { setYm(m); setView('month'); }} />}
  </>);
}

function Today({ onReview }: { onReview: () => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState(''); const [dep, setDep] = useState(''); const [f, setF] = useState('all');
  const [sel, setSel] = useState<any>(null); const [stop, setStop] = useState<any>(null); const [out, setOut] = useState<any>(null); const [, tick] = useState(0);
  const { subscribe } = useLive();
  const load = () => api('/attendance/live').then(setRows);
  useEffect(() => { load(); const off = subscribe(ev => ev === 'attendance' && load()); const t = setInterval(() => tick(x => x + 1), 30000), again = setInterval(load, 60000); return () => { off(); clearInterval(t); clearInterval(again); }; }, []);
  const deps = useMemo(() => [...new Map((rows || []).filter(e => e.department).map(e => [e.department.id, e.department.name])).entries()], [rows]);
  const count = (s: string[]) => rows?.filter(e => s.includes(stateOf(e))).length ?? 0;
  const late = rows?.filter(e => e.record?.lateMinutes > 0).length ?? 0;
  const groups: [string, string, string[] | null][] = [['all', 'All employees', null], ['arrived', 'At office, not checked in', ['ARRIVED', 'VERIFYING']], ['in', 'Working now', ['WORKING', 'BREAK', 'AWAY', 'VISIT', 'VISIT_WAITING', 'EXTRA']], ['client', 'At client now', ['VISIT', 'VISIT_WAITING']], ['away', 'Out of office', ['AWAY', 'BREAK']], ['late', 'Late today', null], ['leave', 'On leave', ['LEAVE']], ['out', 'Checked out', ['OUT']], ['none', 'Not checked in', ['NOT_IN', 'ABSENT', 'LEFT']]];
  const shown = (rows || []).filter(e => {
    if (q && !`${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (dep && e.department?.id !== dep) return false;
    if (f === 'late') return e.record?.lateMinutes > 0;
    const g = groups.find(x => x[0] === f)?.[2]; return !g || g.includes(stateOf(e));
  });
  return (<>
    <div className="track-sum">{groups.map(([k, l, s]) => <button key={k} className={`tint${f === k ? ' on' : ''}`} style={{ '--c': SUM_COL[k] } as any} onClick={() => setF(k)}><div className="muted small">{l}</div><div className="n">{k === 'all' ? rows?.length ?? '–' : k === 'late' ? late : count(s!)}</div></button>)}</div>
    {rows && <div className="row small" style={{ gap: 14, flexWrap: 'wrap', margin: '2px 0 10px' }}>
      <span>In the office <b>{rows.filter(e => e.presence?.zoneInside && !['OUT', 'NOT_IN'].includes(stateOf(e))).length}</b></span>
      <span>Open sessions <b>{rows.filter(e => e.sessions?.some((x: any) => x.status === 'OPEN')).length}</b></span>
      <span>Working after the shift <b>{rows.filter(e => e.sessions?.some((x: any) => x.status === 'OPEN' && x.type === 'ADDITIONAL')).length}</b></span>
      <span>Worked today <b>{minH(rows.reduce((t, e) => t + (e.day?.workMinutes || 0), 0))}</b></span>
      <span>Beyond the full day <b>{minH(rows.reduce((t, e) => t + Math.max(0, (e.day?.workMinutes || 0) - (e.day?.targetMinutes || 480)), 0))}</b></span>
      {rows.some(e => e.toCheck > 0) && <button className="btn sm" style={{ color: '#B45309' }} onClick={onReview}><ShieldAlert size={13} />{rows.reduce((t, e) => t + (e.toCheck || 0), 0)} to check</button>}
    </div>}
    <div className="filters">
      <div style={{ position: 'relative', minWidth: 240 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search name or ID" value={q} onChange={e => setQ(e.target.value)} /></div>
      <select className="input" value={dep} onChange={e => setDep(e.target.value)}><option value="">All departments</option>{deps.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
    </div>
    {!rows ? <div className="emp-grid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="emp-card"><div className="sk" style={{ width: '60%' }} /><div className="sk" /><div className="sk" style={{ width: '40%' }} /></div>)}</div>
      : shown.length === 0 ? <div className="card"><Empty text="No employees match" /></div>
      : <div className="emp-grid">{shown.map(e => <EmpCard key={e.id} e={e} onClick={() => setSel(e)} onStop={() => setStop(e)} onCheckout={() => setOut(e)} />)}</div>}
    {sel && <Detail e={rows!.find(x => x.id === sel.id) || sel} onClose={() => setSel(null)} onStop={() => setStop(rows!.find(x => x.id === sel.id) || sel)} onCheckout={() => setOut(rows!.find(x => x.id === sel.id) || sel)} />}
    {out && <AdminCheckout e={out} onClose={() => setOut(null)} onDone={() => { setOut(null); load(); }} />}
    {stop && <StopExtra e={stop} onClose={() => setStop(null)} onDone={() => { setStop(null); load(); }} />}
  </>);
}

function EmpCard({ e, onClick, onStop, onCheckout }: { e: any; onClick: () => void; onStop: () => void; onCheckout: () => void }) {
  const st = stateOf(e), r = e.record, d = e.day, worked = d?.workMinutes ?? liveMin(r), target = d?.targetMinutes || e.shift?.minWorkMinutes || 480;
  const color = st === 'BREAK' || st === 'AWAY' ? '#E6A23C' : st === 'VISIT' ? VISIT : st === 'VISIT_WAITING' ? '#B45309' : st === 'EXTRA' ? '#7A5AF8' : COL[st] || COL[r?.status] || COL.NOT_IN;
  const pct = Math.min(100, Math.round((worked / target) * 100));
  const left = !r?.checkOut && leftAt(r), note = noteOf(e, st);
  const canOut = ['WORKING', 'BREAK', 'AWAY', 'VISIT', 'VISIT_WAITING'].includes(st) && !r?.checkOut && afterShift(e);
  const code = `${e.employeeCode}${e.department ? ` · ${e.department.name}` : ''}`;
  // Every card has the same rows, one line each, so all cards are the same size. The rest is behind "View more".
  return (
    <div className="emp-card tint" style={{ '--c': color === COL.NOT_IN ? '#8A958E' : color } as any} onClick={onClick}>
      <div className="row"><Avatar name={e.name} src={e.photoUrl} /><div style={{ flex: 1, minWidth: 0 }}>
        <div className="cut" style={{ fontWeight: 600 }}><EmpLink id={e.id} name={e.name} /></div>
        <div className="row" style={{ gap: 6 }}><span className="small muted cut" style={{ flex: 1 }} title={code}>{code}</span>
          <span className="badge st">{['WORKING', 'BREAK', 'AWAY', 'VISIT', 'VISIT_WAITING', 'EXTRA', 'ARRIVED', 'VERIFYING'].includes(st) && <span className="pulse" style={{ background: color, marginRight: 2 }} />}{st === 'WFH' ? 'WFH' : LABEL[st] || st}</span></div></div></div>
      <div className="times"><div><span>Check-in</span><b>{fmtTime(r?.checkIn)}</b></div>
        {left ? <div title="Left the office. If they do not come back, this is the check-out time."><span>Left</span><b style={{ color: st === 'VISIT' ? VISIT : '#9A6516' }}>{fmtTime(left)}</b></div> : <div><span>Check-out</span><b>{fmtTime(r?.checkOut)}</b></div>}
        <div><span>Worked</span><b>{fmtMin(worked)}</b></div></div>
      <div><div className="bar"><i style={{ width: `${pct}%`, background: pct >= 100 ? 'var(--primary-dark)' : color === COL.NOT_IN ? 'var(--border)' : color }} /></div>
        <div className="row small muted" style={{ justifyContent: 'space-between', marginTop: 6, height: 24 }}><span>{pct}% of {fmtMin(target)}</span>{r?.lateMinutes > 0 ? <span className="num" style={{ '--c': '#DC5555' } as any}>Late {r.lateMinutes}m</span> : <span>{e.shift ? `${e.shift.startTime}–${e.shift.endTime}` : 'No shift'}</span>}</div></div>
      <div className="row small foot"><span className="cut" style={{ flex: 1, ...(note.bad ? { color: '#B03C3C', fontWeight: 600 } : { color: 'var(--muted)' }) }} title={note.text}>{note.text}</span>
        {st === 'EXTRA' && <button className="btn sm" onClick={ev => { ev.stopPropagation(); onStop(); }} title="Stop additional hours"><Square size={12} />Stop</button>}
        {canOut && <button className="btn sm" onClick={ev => { ev.stopPropagation(); onCheckout(); }} title="Still checked in after the shift: check out now or at a chosen time"><DoorOpen size={12} />Check out</button>}
        <button className="more" onClick={ev => { ev.stopPropagation(); onClick(); }}>View more</button></div>
    </div>
  );
}

/** The one line on a card: a problem first, then where they are, then the phone and the break. */
function noteOf(e: any, st: string): { text: string; bad?: boolean } {
  const r = e.record, d = e.day, p = e.presence, n = e.now;
  if (e.issues?.length) return { text: `⚠ ${e.issues.map((x: any) => ISSUE[x.kind] || x.kind).join(', ')}`, bad: true };
  const ago = p?.zoneAt ? sinceMin(p.zoneAt) : null;
  if (r?.checkIn && !r.checkOut && (ago == null || ago > 30)) return { text: ago == null ? '⚠ No phone report today' : `⚠ Phone silent ${fmtAgo(ago)}`, bad: true };
  if (verifiedAt(r)?.late) return { text: '⚠ Check-in not verified', bad: true };
  if (d?.extraBreakMinutes > 0) return { text: `⚠ Break ${d.breakMinutes}/${d.breakAllowed}m (+${d.extraBreakMinutes})`, bad: true };
  if (st === 'ARRIVED' || st === 'VERIFYING') return { text: `Reached ${fmtTime(p.arrivedAt)}, ${st === 'VERIFYING' ? 'verifying now' : 'not verified yet'}` };
  if (st === 'LEFT') return { text: `Came ${fmtTime(p.arrivedAt)}, left ${fmtTime(p.leftAt)}` };
  if (['VISIT', 'VISIT_WAITING'].includes(st) && n?.client) return { text: n.client };
  if (d && r?.checkIn) return { text: `Break ${d.breakMinutes}/${d.breakAllowed}m${d.exitCount > 0 ? ` · Out ${d.exitCount}×` : ''}` };
  return { text: '' };
}
const fmtAgo = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

const ISSUE: Record<string, string> = { LOCATION_OFF: 'Location off', MOCK_LOCATION: 'Fake GPS', NO_LOCATION_AT_END: 'No location at shift end', UNSURE_EXIT: 'Leaving not sure', RETURN_NOT_CONFIRMED: 'Return not confirmed', LOCATION_JUMP: 'Location jump', SIGNALS_CONFLICT: 'WiFi and GPS differ', ARRIVED_NOT_CONFIRMED: 'Did not confirm check-in', CHECKIN_LIMIT: 'Check-in limit' };
/** The phone: when it last reported (GPS or office WiFi), its app version, and problems the system noticed today. */
function PhoneLine({ e }: { e: any }) {
  const at = e.presence?.zoneAt, m = at ? Math.round((Date.now() - +new Date(at)) / 60000) : null, working = e.record?.checkIn && !e.record?.checkOut, old = working && (m == null || m > 30);
  if (!e.record?.checkIn && !e.issues?.length) return null;
  return <div className="small" style={{ display: 'grid', gap: 3 }} onClick={ev => ev.stopPropagation()}>
    <div className="row muted" style={{ gap: 6, flexWrap: 'wrap' }}><span style={old ? { color: 'var(--danger)', fontWeight: 600 } : undefined} title="Last GPS or office WiFi report from the phone">📶 {m == null ? 'No report from the phone today' : m < 1 ? 'Phone reported just now' : `Phone reported ${m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`} ago`}</span>{e.device?.appVersion && <span title={e.device.model || ''}>· App {e.device.appVersion.split('+')[0]}</span>}</div>
    {e.issues?.map((x: any) => <div key={x.kind} title={x.detail} style={{ color: 'var(--danger)', fontWeight: 600 }}>⚠ {ISSUE[x.kind] || x.kind}</div>)}
  </div>;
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
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const day = e.record.date.slice(0, 10);
      await api('/attendance/manual', { method: 'POST', json: { employeeId: e.id, type: 'CHECK_OUT', at: new Date(`${day}T${time}:00+05:30`).toISOString(), note } });
      toast(`${e.name} checked out at ${time}`); onDone();
    } catch (err: any) { toast(err.message, true); } finally { setBusy(false); }
  }
  return <Modal title={`Check out ${e.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!time || note.trim().length < 3 || busy} onClick={save}>Check out</button></>}>
    <div className="form">
      <p className="small full">Checked in {fmtTime(e.record?.checkIn)}.{left ? ` Phone reported leaving at ${fmtTime(left)}.` : e.presence?.zoneAt ? ` Phone last reported ${fmtTime(e.presence.zoneAt)}.` : ''} Choose when they left; worked hours are counted until then. Recorded as a manual check-out.</p>
      <Field label="Check-out time"><input className="input" type="time" value={time} onChange={ev => setTime(ev.target.value)} /></Field>
      <Field label="Reason" full><input className="input" placeholder="e.g. phone did not report leaving" value={note} onChange={ev => setNote(ev.target.value)} /></Field>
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

function Detail({ e, onClose, onStop, onCheckout }: { e: any; onClose: () => void; onStop: () => void; onCheckout: () => void }) {
  const r = e.record, st = stateOf(e); const evs = r?.events || [];
  return <Modal title={e.name} onClose={onClose}>
    <div className="row" style={{ marginBottom: 12 }}><Avatar name={e.name} src={e.photoUrl} /><div><div style={{ fontWeight: 600 }}>{e.employeeCode} · {e.designation || 'Employee'}</div><div className="small muted row" style={{ gap: 10 }}><span className="row" style={{ gap: 3 }}><MapPin size={12} />{e.office || 'No office'}</span><span className="row" style={{ gap: 3 }}><Clock size={12} />{e.shift ? `${e.shift.startTime}–${e.shift.endTime}` : 'No shift'}</span></div></div></div>
    <div className="grid g3" style={{ marginBottom: 14 }}>{[['Check-in (reached office)', fmtTime(r?.checkIn)], ['Verified', verifiedAt(r)?.text.replace('Verified ', '') || (r?.checkIn ? fmtTime(r.checkIn) : '–')], ['Check-out', r?.checkOut ? fmtTime(r.checkOut) : leftAt(r) ? `Left ${fmtTime(leftAt(r))}` : '–'], ['Client visit', fmtMin(e.day?.visitMinutes)], ['Worked', minH(e.day?.workMinutes ?? liveMin(r))], ...(e.day?.afterShift > 0 ? [['In shift · after shift', `${fmtMin(e.day.inShift)} · ${fmtMin(e.day.afterShift)}`]] : []), ['Break', e.day ? `${fmtMin(e.day.breakMinutes)} of ${fmtMin(e.day.breakAllowed)}${e.day.breakPaid ? '' : ' (unpaid)'}` : fmtMin(r?.breakMinutes)], ['Extra break', fmtMin(e.day?.extraBreakMinutes)], ['Went out', e.day ? `${e.day.exitCount} times · ${fmtMin(e.day.exitMinutes)}` : '–'], ['Work from home', r?.wfh ? 'Yes' : 'No'], ['Late', minH(r?.lateMinutes)], ['Status', LABEL[stateOf(e)] || stateOf(e)]].map(([l, v]) => <div key={l} className="card" style={{ padding: 10 }}><div className="small muted">{l}</div><b>{v}</b></div>)}</div>
    <div style={{ marginBottom: 12, display: 'grid', gap: 8 }}><PresenceLine e={e} /><PhoneLine e={e} />
      {e.now && (['VISIT', 'VISIT_WAITING', 'OUT', 'BREAK'].includes(e.now.state) || e.now.visitNow) && <NowStatus n={e.now} />}
      {st === 'EXTRA' && <ExtraLine e={e} onStop={onStop} />}
      {['WORKING', 'BREAK', 'AWAY', 'VISIT', 'VISIT_WAITING'].includes(st) && !r?.checkOut && afterShift(e) && <CheckoutLine e={e} onCheckout={onCheckout} />}</div>
    {e.day?.segments?.length > 0 && <div style={{ marginBottom: 14 }}><DayBar r={r} d={e.day} /><div className="row small muted" style={{ gap: 12, marginTop: 4 }}><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#16845B', marginRight: 4 }} />Work</span><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: BREAK, marginRight: 4 }} />Break</span><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: VISIT, marginRight: 4 }} />Client visit</span></div></div>}
    <Sessions list={e.sessions} />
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
