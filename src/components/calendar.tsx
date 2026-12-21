'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckSquare, X, Clock, Trash2, Undo2, MapPin } from 'lucide-react';
import { api, fmtMin, fmtTime, photoUrl, minH } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { DayParts, PART, PartsBar } from '@/components/day-parts';
import { NowStatus } from '@/components/now-status';
import { partLabel } from '@/components/leave';
import { Badge, useToast } from './ui';

const COLORS: Record<string, string> = { PRESENT: '#16845B', WORKING: '#16845B', LATE: '#E6A23C', HALF_DAY: '#E6A23C', ABSENT: '#DC5555', LEAVE: '#3B5FA8', WFH: '#1F6E8C', HOLIDAY: '#6A4BAA' };
const SET: [string, string, boolean][] = [['PRESENT', 'Present (full day)', true], ['HALF_DAY', 'Half day', false], ['WFH', 'Work from home (full day)', true], ['ABSENT', 'Absent', false]];
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** Minutes the time zone is ahead of UTC on a date (e.g. 330 for India). */
function tzOffset(date: string, tz: string) {
  const d = new Date(date + 'T12:00:00Z');
  return (Date.parse(d.toLocaleString('en-US', { timeZone: tz })) - Date.parse(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 60000;
}

/**
 * Month / week / day attendance calendar from /attendance/calendar data.
 * With employeeId the admin can change days: select several days and set a status, or open a day hour by hour
 * and mark hours as worked.
 */
export function AttendanceCalendar({ data, month, setMonth, employeeId, onChanged, date, onDate }: { data: any; month: string; setMonth: (m: string) => void; employeeId?: string; onChanged?: () => void; date?: string; onDate?: (d: string) => void }) {
  const toast = useToast();
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [selI, setSelI] = useState<string>(todayIST());
  const sel = date ?? selI; // the page can control the selected date (summary cards follow it)
  const setSel = (d: string) => (onDate ? onDate(d) : setSelI(d));
  const [picking, setPicking] = useState(false); const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate(); const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const key = (d: number) => `${month}-${String(d).padStart(2, '0')}`;
  const rec: Record<string, any> = {}; data?.records.forEach((r: any) => (rec[r.date.slice(0, 10)] = r));
  const hol: Record<string, any> = {}; data?.holidays.forEach((h: any) => (hol[h.date.slice(0, 10)] = h));
  const leaveOn = (k: string) => data?.leaves.find((l: any) => l.fromDate.slice(0, 10) <= k && l.toDate.slice(0, 10) >= k);
  const status = (k: string) => rec[k]?.status || (hol[k] ? 'HOLIDAY' : leaveOn(k) ? (leaveOn(k).kind === 'WFH' ? 'WFH' : 'LEAVE') : null);
  const shift = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };
  const today = todayIST();
  const changed = (r: any) => !!(r && (r.statusOverride || r.adjustments?.length));

  const selDate = new Date(sel + 'T00:00:00Z');
  const weekStart = new Date(+selDate - selDate.getUTCDay() * 864e5);
  const weekKeys = Array.from({ length: 7 }, (_, i) => new Date(+weekStart + i * 864e5).toISOString().slice(0, 10));
  const r = rec[sel], late = r?.parts?.find((p: any) => p.kind === 'LATE')?.minutes || 0;

  async function run(fn: () => Promise<any>, ok: string) {
    setBusy(true);
    try { await fn(); toast(ok); onChanged?.(); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  const setDays = (dates: string[], status: string, fullDay: boolean) => run(async () => {
    await api('/attendance/adjust', { method: 'POST', json: { employeeId, dates, status, fullDay, note: note || undefined } });
    setPicked([]); setPicking(false); setNote('');
  }, `${dates.length} day${dates.length === 1 ? '' : 's'} updated`);
  const undoDay = (date: string) => run(() => api('/attendance/adjust/reset', { method: 'POST', json: { employeeId, date } }), 'Changes undone');

  const Cell = ({ k, n }: { k: string; n: number }) => {
    const s = status(k), x = rec[k], on = picked.includes(k), future = k > today;
    return (
      <div className={`day${(picking ? on : sel === k) ? ' sel' : ''}`} style={{ ...(s ? { borderLeft: `3px solid ${COLORS[s]}` } : {}), ...(picking && on ? { background: 'var(--primary-light)' } : {}), ...(picking && future ? { opacity: .45, cursor: 'not-allowed' } : {}) }}
        onClick={() => { if (picking) { if (!future) setPicked(p => (on ? p.filter(d => d !== k) : [...p, k])); } else setSel(k); }}
        onDoubleClick={() => { if (!picking) { setSel(k); setView('day'); } }}>
        <span className="num row" style={{ justifyContent: 'space-between' }}>{n}{picking && !future && <input type="checkbox" readOnly checked={on} style={{ pointerEvents: 'none' }} />}</span>
        {s && <Badge v={s} />}{x?.checkIn && <span className="muted">{fmtTime(x.checkIn)}–{x.live && x.now?.state !== 'CHECKED_OUT' ? 'now' : x.checkOut ? fmtTime(x.checkOut) : '…'}</span>}{x?.parts?.length > 0 && <PartsBar parts={x.parts} />}
        {changed(x) && <span className="small" style={{ color: '#2F7FC1' }}>Changed by admin</span>}{x?.issues?.some((i: any) => i.status === 'OPEN') && <span className="small" style={{ color: 'var(--danger)', fontWeight: 600 }}>⚠ To check</span>}{hol[k] && <span className="muted">{hol[k].name}</span>}
      </div>);
  };

  return <div>
    <div className="page-head" style={{ marginBottom: 10 }}>
      <div className="row"><button className="icon-btn" onClick={() => shift(-1)}><ChevronLeft size={16} /></button><h2 style={{ minWidth: 130, textAlign: 'center' }}>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2><button className="icon-btn" onClick={() => shift(1)}><ChevronRight size={16} /></button></div>
      <div className="row">
        {employeeId && view !== 'day' && <button className={`btn${picking ? ' primary' : ''}`} onClick={() => { setPicking(p => !p); setPicked([]); }}><CheckSquare size={15} />{picking ? 'Selecting days…' : 'Select days'}</button>}
        <div className="tabs">{(['month', 'week', 'day'] as const).map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => { setView(v); if (v === 'day') setPicking(false); }}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div>
      </div>
    </div>
    <div className="legend" style={{ marginBottom: 10 }}>{['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE', 'WFH', 'HOLIDAY'].map(s => <Badge key={s} v={s} />)}</div>

    {picking && <div className="card row" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8, borderColor: 'var(--primary)', background: 'var(--primary-light)' }}>
      <b className="small">{picked.length ? `${picked.length} day${picked.length === 1 ? '' : 's'} selected` : 'Click days to select them'}</b>
      <input className="input" style={{ flex: '1 1 180px', maxWidth: 280 }} placeholder="Reason (needed, sent to the employee)" value={note} onChange={e => setNote(e.target.value)} />
      {SET.map(([st, label, full]) => <button key={st} className={`btn sm${st === 'PRESENT' ? ' primary' : st === 'ABSENT' ? ' danger' : ''}`} disabled={!picked.length || busy} onClick={() => setDays(picked, st, full)}>Mark {label.toLowerCase()}</button>)}
      <button className="btn sm" disabled={!picked.length || busy} onClick={() => run(async () => { for (const d of picked) await api('/attendance/adjust/reset', { method: 'POST', json: { employeeId, date: d } }); setPicked([]); setPicking(false); }, 'Changes undone')}><Undo2 size={13} />Undo changes</button>
      <button className="icon-btn" title="Stop selecting" onClick={() => { setPicking(false); setPicked([]); }}><X size={15} /></button>
    </div>}

    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 280px', alignItems: 'start' }}>
      {view !== 'day' ? <div className="cal" key={month + view}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="dow">{d}</div>)}
        {view === 'month' ? <>{Array.from({ length: first }).map((_, i) => <div key={'e' + i} className="day empty" />)}{Array.from({ length: days }, (_, i) => <Cell key={i} k={key(i + 1)} n={i + 1} />)}</>
          : weekKeys.map(k => <Cell key={k} k={k} n={+k.slice(8)} />)}
      </div> : employeeId ? <DayHours employeeId={employeeId} date={sel} setDate={d => { setSel(d); if (d.slice(0, 7) !== month) setMonth(d.slice(0, 7)); }} onChanged={() => onChanged?.()} />
        : <div className="card muted small">Hourly view needs an employee.</div>}
      <div className="card" style={{ animation: 'fade .2s' }}>
        <h3 style={{ marginBottom: 10 }}>{new Date(sel + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })}</h3>
        {status(sel) ? <div style={{ display: 'grid', gap: 8 }}>
          <div className="row" style={{ gap: 6 }}><Badge v={status(sel)} />{r?.wfh && status(sel) !== 'WFH' && <Badge v="WFH" />}</div>
          <NowStatus n={sel === today ? r?.now : null} />
          {r?.issues?.map((i: any) => <div key={i.kind} className="small" style={{ padding: '6px 8px', borderRadius: 4, background: i.status === 'OPEN' ? '#FBEAEA' : 'var(--bg)', color: i.status === 'OPEN' ? '#B03C3C' : 'var(--muted)' }}><b>{i.status === 'OPEN' ? '⚠ To check' : '✓ Checked'}:</b> {i.detail}</div>)}
          {r?.parts?.length > 0 && <DayParts parts={r.parts} list />}
          {[['Check-in', fmtTime(r?.checkIn)], ...(late ? [['Came late by', minH(late)]] : []), ['Check-out', fmtTime(r?.checkOut)], ['Total working hours', minH(r?.workMinutes)], ...(r?.afterShift != null && r?.workMinutes > 0 ? [...(r.beforeShift > 0 ? [['Before the shift', minH(r.beforeShift)]] : []), ['In the shift', minH(r.workMinutes - r.afterShift - (r.beforeShift || 0))], ['After the shift', minH(r.afterShift)]] : []), ['Extra hours', r?.overtime?.status === 'PENDING' ? `${minH(r.overtime.minutes)} waiting` : minH(r?.overMinutes)], ['Client visit', minH(r?.visitMinutes)], ['Break', fmtMin(r?.breakMinutes)], ...(r?.lateMinutes > 0 ? [['Late time counted', minH(r.lateMinutes)]] : late && r?.checkOut ? [['Late time', 'not counted']] : []), ...(r?.lateMinutes > 0 && r?.checkOut ? [['Late time made up', minH(r.lateMadeUp)], ['Late time remaining', minH(r.lateRemaining)]] : [])].map(([l, v]) => <div key={l} className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">{l}</span><b className="small">{v}</b></div>)}
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">Verification</span>{r?.verifyStatus ? <Badge v={r.verifyStatus} /> : <b className="small">–</b>}</div>
          {hol[sel] && <div className="small">Holiday: {hol[sel].name}</div>}{leaveOn(sel) && <div className="small">{leaveOn(sel).kind === 'WFH' ? 'Work from home' : `${leaveOn(sel).half ? `Leave (${partLabel(leaveOn(sel))})` : leaveOn(sel).kind === 'EXTRA' ? 'Extra leave' : 'Leave'}: ${leaveOn(sel).leaveType?.name || 'Leave'}`}</div>}
          {changed(r) && <div className="small" style={{ color: '#2F7FC1' }}>Changed by admin{r.adjustments?.length ? ` · ${r.adjustments.length} time range${r.adjustments.length === 1 ? '' : 's'} marked worked` : ''}{r.adjustNote ? ` · "${r.adjustNote}"` : ''}</div>}
          <div className="row" style={{ flexWrap: 'wrap' }}>{r?.events?.filter((e: any) => e.photo && !e.photo.deleted).map((e: any) => <img key={e.photo.id} src={photoUrl(e.photo.id)} alt="" style={{ width: 70, height: 70, objectFit: 'cover', borderRadius: 6 }} />)}</div>
        </div> : <div className="muted small">No attendance recorded</div>}
        {employeeId && sel <= today && <div style={{ display: 'grid', gap: 6, marginTop: 14 }}>
          {view !== 'day' && <button className="btn" onClick={() => setView('day')}><Clock size={14} />Open hour by hour</button>}
          <button className="btn primary" disabled={busy} onClick={() => setDays([sel], 'PRESENT', true)}>Mark present (full day)</button>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" style={{ flex: 1 }} disabled={busy} onClick={() => setDays([sel], 'HALF_DAY', false)}>Half day</button>
            <button className="btn sm" style={{ flex: 1 }} disabled={busy} onClick={() => setDays([sel], 'WFH', true)}>WFH</button>
            <button className="btn sm danger" style={{ flex: 1 }} disabled={busy} onClick={() => setDays([sel], 'ABSENT', false)}>Absent</button>
          </div>
          {changed(r) && <button className="btn sm" disabled={busy} onClick={() => undoDay(sel)}><Undo2 size={13} />Undo admin changes</button>}
          <p className="small muted">Tip: double-click a day to open it hour by hour, or use "Select days" to change several days at once.</p>
        </div>}
      </div>
    </div>
  </div>;
}

/** One day, hour by hour: worked / out / marked by admin; select hours and mark them as worked. */
function DayHours({ employeeId, date, setDate, onChanged }: { employeeId: string; date: string; setDate: (d: string) => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<any>(`/attendance/day/${employeeId}?date=${date}`, [date]);
  const [picked, setPicked] = useState<number[]>([]); const [last, setLast] = useState<number | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; t: number } | null>(null);
  const [allHours, setAllHours] = useState(false); const [note, setNote] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  useEffect(() => { if (date !== todayIST()) return; const t = setInterval(reload, 60000); return () => clearInterval(t); }, [date]); // eslint-disable-line react-hooks/exhaustive-deps
  const tz = data?.timezone || 'Asia/Kolkata';
  const dayStart = Date.parse(date + 'T00:00:00Z') - tzOffset(date, tz) * 60000;
  const isFuture = date > todayIST();

  // Time ranges (ms) of the day by kind.
  const segs = useMemo(() => {
    const out: { a: number; b: number; kind: string }[] = (data?.parts || []).map((p: any) => ({ a: +new Date(p.from), b: +new Date(p.to), kind: p.kind }));
    const rec = data?.record;
    if (!rec?.checkIn && data?.presence?.arrivedAt) {
      // Reached the office but never checked in: show where they were as a placeholder.
      const a = +new Date(data.presence.arrivedAt), b = data.presence.leftAt ? +new Date(data.presence.leftAt) : Math.min(Date.now(), dayStart + 864e5);
      if (b > a) out.push({ a, b, kind: 'arrived' });
    }
    for (const x of rec?.adjustments || []) out.push({ a: +new Date(x.fromAt), b: +new Date(x.toAt), kind: 'admin' });
    return out;
  }, [data, dayStart]);

  const sh = data?.shift; const hm = (t?: string) => (t ? +t.slice(0, 2) * 60 + +t.slice(3) : 0);
  const sStart = sh ? hm(sh.startTime) : 570, sEnd = sh ? hm(sh.endTime) : 1110;
  const used = [...segs, ...(data?.visits || []).map((v: any) => ({ a: +new Date(v.fromAt), b: +new Date(v.toAt) }))].map(s => [Math.floor((s.a - dayStart) / 36e5), Math.ceil((s.b - dayStart) / 36e5)]);
  const lo = allHours ? 0 : Math.max(0, Math.min(Math.floor(sStart / 60) - 1, ...used.map(u => u[0]))), hi = allHours ? 24 : Math.min(24, Math.max(Math.ceil(sEnd / 60) + 1, ...used.map(u => u[1])));
  const hours = Array.from({ length: hi - lo }, (_, i) => lo + i);
  const KINDS: Record<string, [string, string]> = { ...Object.fromEntries(Object.entries(PART).filter(([k]) => k !== 'MARKED' || (data?.parts || []).some((p: any) => p.kind === k))), admin: ['Marked by admin', '#2F7FC1'], arrived: ['At office, not checked in', '#B9C7BF'] }, COL = { admin: '#2F7FC1' };
  const sumOf = (k: string) => (data?.parts || []).filter((p: any) => p.kind === k).reduce((t: number, p: any) => t + p.minutes, 0);
  const visits: any[] = data?.visits || [], ms = (x: string) => +new Date(x);
  // Minutes really away at the client inside this visit.
  const away = (v: any) => Math.round((data?.parts || []).filter((p: any) => p.kind === 'VISIT').reduce((t: number, p: any) => t + Math.max(0, Math.min(ms(p.to), ms(v.toAt)) - Math.max(ms(p.from), ms(v.fromAt))), 0) / 6e4);
  // What a moment of the day was, for the text at the cursor: the coloured part, or what an empty space means.
  function at(t: number): { c: string; title: string; text: string; visits: any[] } {
    const span = (a: number, b: number) => `${fmtTime(new Date(a).toISOString())} – ${fmtTime(new Date(b).toISOString())} (${b - a < 6e4 ? 'under 1 min' : b - a < 36e5 ? `${Math.round((b - a) / 6e4)} min` : fmtMin(Math.round((b - a) / 6e4))})`;
    const on = visits.filter(v => ms(v.fromAt) <= t && t < ms(v.toAt)), rec = data?.record, main = segs.filter(s => s.kind !== 'admin').sort((a, b) => a.a - b.a), s = main.find(s => s.a <= t && t < s.b), m = segs.find(s => s.kind === 'admin' && s.a <= t && t < s.b);
    const of = (c: string, title: string, text: string) => ({ c, title: m ? `${title} · marked as worked by admin` : title, text, visits: on });
    if (s) return of(KINDS[s.kind][1], KINDS[s.kind][0], span(s.a, s.b));
    const prev = main.filter(s => s.b <= t).at(-1), next = main.find(s => s.a > t), start = dayStart + sStart * 6e4, end = dayStart + sEnd * 6e4;
    if (t > Date.now()) return of('#B9C7BF', 'Still to come', '');
    if (prev && next) return prev.b >= end ? of('#B9C7BF', 'Checked out, not in the office', span(prev.b, next.a)) : of(PART.OUT[1], 'Out of office', `${span(prev.b, next.a)}${next.a - prev.b <= 15 * 6e4 ? ', a short step out' : ''}`);
    if (!main.length) return of('#B9C7BF', t < start || t >= end ? 'Outside the shift' : 'Nothing recorded', '');
    if (!prev) return of('#B9C7BF', t < start ? 'Before the shift' : 'Not here yet', t < start ? `The shift starts at ${fmtTime(new Date(start).toISOString())}` : '');
    return of('#B9C7BF', rec?.checkOut ? 'Checked out' : 'Not in the office', `since ${fmtTime(new Date(prev.b).toISOString())}`);
  }
  // Short steps out between two parts, so they are coloured and not just an empty space.
  const steps = segs.filter(s => s.kind !== 'admin').sort((a, b) => a.a - b.a).flatMap((s, i, l) => { const n = l[i + 1]; return n && n.a - s.b >= 1000 && s.b < dayStart + sEnd * 6e4 ? [{ a: s.b, b: n.a, kind: 'OUT' }] : []; });
  const pad = (n: number) => String(n).padStart(2, '0');

  function click(h: number, shift: boolean) {
    if (isFuture) return;
    if (shift && last != null) { const [a, b] = [Math.min(last, h), Math.max(last, h)]; setPicked(p => [...new Set([...p, ...Array.from({ length: b - a + 1 }, (_, i) => a + i)])]); }
    else setPicked(p => (p.includes(h) ? p.filter(x => x !== h) : [...p, h]));
    setLast(h);
  }
  const ranges = () => { const s = [...picked].sort((a, b) => a - b), out: { from: string; to: string }[] = []; for (const h of s) { const l = out[out.length - 1]; if (l && +l.to.slice(0, 2) === h) l.to = `${pad(h + 1 === 24 ? 0 : h + 1)}:00`; else out.push({ from: `${pad(h)}:00`, to: `${pad(h + 1 === 24 ? 0 : h + 1)}:00` }); } return out; };
  async function mark(list: { from: string; to: string }[]) {
    try { await api('/attendance/adjust/hours', { method: 'POST', json: { employeeId, date, ranges: list, note: note || undefined } }); toast('Marked as worked'); setPicked([]); setNote(''); setFrom(''); setTo(''); reload(); onChanged(); } catch (e: any) { toast(e.message, true); }
  }
  async function remove(id: string) { try { await api(`/attendance/adjust/hours/${id}`, { method: 'DELETE' }); reload(); onChanged(); } catch (e: any) { toast(e.message, true); } }
  const step = (n: number) => setDate(new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10));
  const d = data?.day;

  return <div className="card">
    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 10 }}>
      <div className="row"><button className="icon-btn" onClick={() => step(-1)}><ChevronLeft size={16} /></button><input type="date" className="input" style={{ maxWidth: 170 }} value={date} onChange={e => e.target.value && setDate(e.target.value)} /><button className="icon-btn" onClick={() => step(1)}><ChevronRight size={16} /></button></div>
      <div className="row small" style={{ gap: 10, flexWrap: 'wrap' }}>{Object.entries(KINDS).map(([k, [l, c]]) => <span key={k} className="row" style={{ gap: 4 }}><i style={{ width: 10, height: 10, borderRadius: 2, background: c, display: 'inline-block' }} />{l}</span>)}{visits.length > 0 && <span className="row" style={{ gap: 4 }}><i style={{ width: 12, height: 5, borderRadius: 2, border: `1.5px solid ${PART.VISIT[1]}`, display: 'inline-block' }} />Visit time asked for</span>}</div>
    </div>
    {d && <div className="row small" style={{ gap: 14, marginBottom: 8, flexWrap: 'wrap' }}><span>Worked <b>{fmtMin(d.workMinutes)}</b></span><span>Break <b>{fmtMin(d.breakMinutes)}</b> of {fmtMin(d.breakAllowed)}</span>{(['LATE', 'VISIT', 'OUT', 'EXTRA', 'LOP'] as const).map(k => sumOf(k) > 0 && <span key={k} style={{ color: PART[k][1] }}>{PART[k][0]} <b>{fmtMin(sumOf(k))}</b></span>)}{d.exitCount > 0 && <span>Out <b>{d.exitCount}×</b></span>}{d.manualMinutes > 0 && <span style={{ color: COL.admin }}>Marked by admin <b>{fmtMin(d.manualMinutes)}</b></span>}</div>}
    {!data?.record?.checkIn && sumOf('LATE') > 0 && <div className="small" style={{ marginBottom: 8, fontWeight: 600, color: PART.LATE[1] }}>Not checked in yet: late by {fmtMin(sumOf('LATE'))} so far</div>}
    {data?.presence?.arrivedAt && <div className="small row" style={{ gap: 4, marginBottom: 8 }}><MapPin size={12} />Reached the office at <b>{fmtTime(data.presence.arrivedAt)}</b>{data.record?.checkIn ? ' (used as check-in time when the shift uses arrival time)' : ' · did not check in'}{data.presence.leftAt ? ` · left at ${fmtTime(data.presence.leftAt)}` : ''}</div>}

    {tip && (() => { const i = at(tip.t); return <div style={{ position: 'fixed', zIndex: 60, left: Math.min(tip.x + 14, window.innerWidth - 300), top: tip.y + 18, maxWidth: 290, pointerEvents: 'none', background: '#1F2A24', color: '#fff', borderRadius: 8, padding: '8px 10px', fontSize: 12, lineHeight: 1.45, boxShadow: '0 6px 20px rgba(0,0,0,.25)' }}>
      <div style={{ opacity: .7 }}>{fmtTime(new Date(tip.t).toISOString())}</div>
      <div className="row" style={{ gap: 6 }}><i style={{ width: 9, height: 9, borderRadius: 2, background: i.c, flexShrink: 0 }} /><b>{i.title}</b></div>{i.text && <div>{i.text}</div>}
      {i.visits.map(v => <div key={v.id} style={{ marginTop: 4, color: '#7FD8EE' }}>Client visit {v.client}: {fmtTime(v.fromAt)} – {fmtTime(v.toAt)}, {v.status === 'APPROVED' ? 'approved' : 'waiting for approval'}</div>)}</div>; })()}
    {data?.now && <div style={{ marginBottom: 8 }}><NowStatus n={data.now} /></div>}
    {data && !isFuture && !visits.length && <div className="small muted" style={{ marginBottom: 8 }}>No client visit on this day.</div>}
    {visits.map(v => { const m = away(v), ok = v.status === 'APPROVED'; return <div key={v.id} className="small" style={{ marginBottom: 8, padding: '6px 8px', borderLeft: `3px solid ${PART.VISIT[1]}`, background: PART.VISIT[1] + '14', borderRadius: 3 }}><b style={{ color: PART.VISIT[1] }}>Client visit: {v.client}</b> · {fmtTime(v.fromAt)} – {fmtTime(v.toAt)} ({fmtMin(Math.round((ms(v.toAt) - ms(v.fromAt)) / 6e4))}) · {!ok ? <b style={{ color: '#B45309' }}>waiting for your approval</b> : m > 0 ? <>approved, away <b>{fmtMin(m)}</b></> : ms(v.fromAt) > Date.now() ? 'approved, not started yet' : data?.record?.checkIn ? 'approved, but the phone did not leave the office in this time, so it counts as office work' : 'approved'}</div>; })}
    <div style={{ display: 'grid', gap: 3 }}>
      {hours.map(h => {
        const a0 = dayStart + h * 36e5, a1 = a0 + 36e5, on = picked.includes(h);
        const inShift = h * 60 + 60 > sStart && h * 60 < sEnd;
        return <div key={h} className="row" style={{ gap: 8, cursor: isFuture ? 'default' : 'pointer', userSelect: 'none' }} onClick={e => click(h, e.shiftKey)}>
          <span className="small muted" style={{ width: 44, textAlign: 'right' }}>{pad(h)}:00</span>
          <div onMouseMove={e => { const b = e.currentTarget.getBoundingClientRect(); setTip({ x: e.clientX, y: e.clientY, t: a0 + Math.min(.9999, Math.max(0, (e.clientX - b.left) / b.width)) * 36e5 }); }} onMouseLeave={() => setTip(null)} style={{ position: 'relative', flex: 1, height: 26, borderRadius: 4, border: `1px solid ${on ? 'var(--primary)' : 'var(--border)'}`, background: on ? 'var(--primary-light)' : inShift ? '#fff' : '#F6F8F7', overflow: 'hidden' }}>
            {[...segs, ...steps].filter(s => s.b > a0 && s.a < a1).map((s, i) => { const l = Math.max(s.a, a0), r = Math.min(s.b, a1); const wide = (r - l) / 36e5; return <i key={i} style={{ position: 'absolute', top: s.kind === 'admin' ? 18 : 2, height: s.kind === 'admin' ? 5 : 15, fontStyle: 'normal', fontSize: 10, lineHeight: '15px', fontWeight: 600, color: '#fff', paddingLeft: wide > .15 ? 5 : 0, overflow: 'hidden', whiteSpace: 'nowrap', left: `${((l - a0) / 36e5) * 100}%`, width: `max(3px, ${((r - l) / 36e5) * 100}%)`, background: KINDS[s.kind][1], borderRadius: 2, boxSizing: 'border-box' }}>{s.kind !== 'WORK' && s.kind !== 'admin' && wide > .15 ? KINDS[s.kind][0] : ''}</i>; })}
            {visits.filter(v => ms(v.toAt) > a0 && ms(v.fromAt) < a1).map(v => { const l = Math.max(ms(v.fromAt), a0), r = Math.min(ms(v.toAt), a1); return <i key={v.id} style={{ position: 'absolute', top: 18, height: 6, left: `${((l - a0) / 36e5) * 100}%`, width: `${((r - l) / 36e5) * 100}%`, border: `1.5px ${v.status === 'APPROVED' ? 'solid' : 'dashed'} ${PART.VISIT[1]}`, background: PART.VISIT[1] + '33', borderRadius: 2, boxSizing: 'border-box' }} />; })}
          </div>
          <input type="checkbox" readOnly checked={on} disabled={isFuture} style={{ pointerEvents: 'none' }} />
        </div>;
      })}
    </div>
    <div className="row small" style={{ justifyContent: 'space-between', marginTop: 6 }}><span className="muted">Click hours to select (Shift+click for a range). Shift {sh ? `${sh.startTime}–${sh.endTime}` : ''}</span><button className="btn sm" onClick={() => setAllHours(v => !v)}>{allHours ? 'Show working hours' : 'Show all 24 hours'}</button></div>

    {!isFuture && <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
      <input className="input" placeholder="Reason (needed, sent to the employee)" value={note} onChange={e => setNote(e.target.value)} />
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <button className="btn primary" disabled={!picked.length} onClick={() => mark(ranges())}>Mark {picked.length || ''} selected hour{picked.length === 1 ? '' : 's'} as worked</button>
        <span className="small muted">or exact time</span>
        <input type="time" className="input" style={{ width: 120 }} value={from} onChange={e => setFrom(e.target.value)} />–<input type="time" className="input" style={{ width: 120 }} value={to} onChange={e => setTo(e.target.value)} />
        <button className="btn" disabled={!from || !to} onClick={() => mark([{ from, to }])}>Mark as worked</button>
      </div>
    </div>}
    {data?.record?.adjustments?.length > 0 && <div style={{ marginTop: 12 }}><h3 style={{ marginBottom: 6 }}>Marked as worked by admin</h3>
      {data.record.adjustments.map((x: any) => <div key={x.id} className="row small" style={{ justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid var(--border)' }}><span><b>{fmtTime(x.fromAt)}–{fmtTime(x.toAt)}</b>{x.note ? <span className="muted"> · {x.note}</span> : null}</span><button className="icon-btn" title="Remove" style={{ color: 'var(--danger)' }} onClick={() => remove(x.id)}><Trash2 size={14} /></button></div>)}</div>}
  </div>;
}
