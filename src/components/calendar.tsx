'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fmtMin, fmtTime, photoUrl } from '@/lib/api';
import { Badge } from './ui';

const COLORS: Record<string, string> = { PRESENT: '#16845B', WORKING: '#16845B', LATE: '#E6A23C', HALF_DAY: '#E6A23C', ABSENT: '#DC5555', LEAVE: '#3B5FA8', HOLIDAY: '#6A4BAA' };

/** Month / week / day attendance calendar from /attendance/calendar data. */
export function AttendanceCalendar({ data, month, setMonth }: { data: any; month: string; setMonth: (m: string) => void }) {
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [sel, setSel] = useState<string>(new Date().toISOString().slice(0, 10));
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate(); const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const key = (d: number) => `${month}-${String(d).padStart(2, '0')}`;
  const rec: Record<string, any> = {}; data?.records.forEach((r: any) => (rec[r.date.slice(0, 10)] = r));
  const hol: Record<string, any> = {}; data?.holidays.forEach((h: any) => (hol[h.date.slice(0, 10)] = h));
  const leaveOn = (k: string) => data?.leaves.find((l: any) => l.fromDate.slice(0, 10) <= k && l.toDate.slice(0, 10) >= k);
  const status = (k: string) => rec[k]?.status || (hol[k] ? 'HOLIDAY' : leaveOn(k) ? 'LEAVE' : null);
  const shift = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };

  const selDate = new Date(sel + 'T00:00:00Z');
  const weekStart = new Date(+selDate - selDate.getUTCDay() * 864e5);
  const weekKeys = Array.from({ length: 7 }, (_, i) => new Date(+weekStart + i * 864e5).toISOString().slice(0, 10));
  const r = rec[sel];
  const brk = r?.events?.length ? r.breakMinutes : 0;

  const Cell = ({ k, n }: { k: string; n: number }) => { const s = status(k), x = rec[k]; return (
    <div className={`day${sel === k ? ' sel' : ''}`} onClick={() => setSel(k)} style={s ? { borderLeft: `3px solid ${COLORS[s]}` } : undefined}>
      <span className="num">{n}</span>{s && <Badge v={s} />}{x?.checkIn && <span className="muted">{fmtTime(x.checkIn)}–{x.checkOut ? fmtTime(x.checkOut) : '…'}</span>}{hol[k] && <span className="muted">{hol[k].name}</span>}
    </div>); };

  return <div>
    <div className="page-head" style={{ marginBottom: 10 }}>
      <div className="row"><button className="icon-btn" onClick={() => shift(-1)}><ChevronLeft size={16} /></button><h2 style={{ minWidth: 130, textAlign: 'center' }}>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2><button className="icon-btn" onClick={() => shift(1)}><ChevronRight size={16} /></button></div>
      <div className="tabs">{(['month', 'week', 'day'] as const).map(v => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div>
    </div>
    <div className="legend" style={{ marginBottom: 10 }}>{['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE', 'HOLIDAY'].map(s => <Badge key={s} v={s} />)}</div>
    <div className="grid" style={{ gridTemplateColumns: view === 'day' ? '1fr' : 'minmax(0,1fr) 260px', alignItems: 'start' }}>
      {view !== 'day' && <div className="cal" key={month + view}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="dow">{d}</div>)}
        {view === 'month' ? <>{Array.from({ length: first }).map((_, i) => <div key={'e' + i} className="day empty" />)}{Array.from({ length: days }, (_, i) => <Cell key={i} k={key(i + 1)} n={i + 1} />)}</>
          : weekKeys.map(k => <Cell key={k} k={k} n={+k.slice(8)} />)}
      </div>}
      <div className="card" style={{ animation: 'fade .2s' }}>
        <h3 style={{ marginBottom: 10 }}>{new Date(sel + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })}</h3>
        {view === 'day' && <input type="date" className="input" value={sel} onChange={e => { setSel(e.target.value); if (e.target.value.slice(0, 7) !== month) setMonth(e.target.value.slice(0, 7)); }} style={{ marginBottom: 10, maxWidth: 200 }} />}
        {status(sel) ? <div style={{ display: 'grid', gap: 8 }}>
          <div><Badge v={status(sel)} /></div>
          {[['Check-in', fmtTime(r?.checkIn)], ['Check-out', fmtTime(r?.checkOut)], ['Total working hours', fmtMin(r?.workMinutes)], ['Break', fmtMin(brk)], ['Late by', r?.lateMinutes ? `${r.lateMinutes} min` : '–']].map(([l, v]) => <div key={l} className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">{l}</span><b className="small">{v}</b></div>)}
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">Verification</span>{r?.verifyStatus ? <Badge v={r.verifyStatus} /> : <b className="small">–</b>}</div>
          {hol[sel] && <div className="small">Holiday: {hol[sel].name}</div>}{leaveOn(sel) && <div className="small">{leaveOn(sel).kind === 'WFH' ? 'Work from home' : `${leaveOn(sel).kind === 'EXTRA' ? 'Extra leave' : 'Leave'}: ${leaveOn(sel).leaveType?.name || 'Leave'}`}</div>}
          <div className="row" style={{ flexWrap: 'wrap' }}>{r?.events?.filter((e: any) => e.photo && !e.photo.deleted).map((e: any) => <img key={e.photo.id} src={photoUrl(e.photo.id)} alt="" style={{ width: 70, height: 70, objectFit: 'cover', borderRadius: 6 }} />)}</div>
        </div> : <div className="muted small">No attendance recorded</div>}
      </div>
    </div>
  </div>;
}
