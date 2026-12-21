'use client';
import { AlarmClock, AlarmClockPlus, BadgeIndianRupee, Coffee, Flag, Hourglass, LogIn, LogOut } from 'lucide-react';
import { fmtTime } from '@/lib/api';
import { VisitLines } from '@/components/visit-decide';
import { hm } from '@/components/month-report';
import { Badge } from '@/components/ui';

/** The three kinds of working time, the same colours as in the app. */
export const EARLY = '#0E9F8E', SHIFT = '#16845B', AFTER = '#7A5AF8', VISIT = '#1AA3C9';
const KIND: Record<string, [string, string]> = { NORMAL: ['In shift', SHIFT], ADDITIONAL: ['After shift', AFTER], VISIT: ['Client visit', VISIT] };
export const Key = ({ c, children }: { c: string; children: any }) => <span className="row small" style={{ gap: 6, display: 'inline-flex' }}><i style={{ width: 9, height: 9, borderRadius: 2, background: c }} />{children}</span>;

/** One day as a card: came and left, hours against what was needed, the day as a line and each kind of hours in a box. */
export function DaySummary({ d, name = '', onDone }: { d: any; name?: string; onDone?: () => void }) {
  const open = d.state === 'OPEN', came = !!d.checkIn, rest = Math.max(0, d.scheduled - d.worked), list: any[] = d.sessions || [];
  const t = (x: any) => (x ? +new Date(x) : Date.now()), a = list.length ? t(list[0].in) : 0, whole = Math.max(60e3, Math.max(0, ...list.map(s => t(s.out))) - a);
  const boxes: [string, any, number, string][] = [['Extra', AlarmClockPlus, d.extra, SHIFT], ['Late', AlarmClock, d.late, '#B45309'], ['LOP', BadgeIndianRupee, d.lop, 'var(--danger)'], ['Short', Hourglass, d.remaining, 'var(--danger)'], ['Break', Coffee, d.breakMinutes || 0, 'var(--muted)'], ['Needed', Flag, d.scheduled, 'var(--muted)']];
  return <div className="card" style={{ marginTop: 12 }}>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><h3>{new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</h3>{d.state === 'INCOMPLETE' ? <span className="badge" style={{ color: '#B45309', background: '#FEF3C7' }}>Check-out not sure</span> : d.status === 'OFF' ? <span className="muted">Weekly off</span> : <Badge v={open ? 'WORKING' : d.status} />}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 20 }}>
      {came && <div>
        <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <span className="row" style={{ gap: 8 }}><LogIn size={18} color={SHIFT} /><span><span className="small muted">Came</span><br /><b>{fmtTime(d.checkIn)}</b></span></span>
          <span className="row" style={{ gap: 8 }}><LogOut size={18} color={SHIFT} /><span><span className="small muted">Left</span><br /><b>{d.checkOut ? fmtTime(d.checkOut) : open ? 'Not yet' : 'Not sure'}</b></span></span>
          <span style={{ textAlign: 'right' }}><b style={{ fontSize: 20 }}>{hm(d.worked)}</b><br /><span className="small muted">{d.scheduled > 0 ? `of ${hm(d.scheduled)}` : 'worked'}</span></span>
        </div>
        <div style={{ display: 'flex', gap: 2, height: 10, margin: '12px 0 8px' }}>{([[d.beforeShift || 0, EARLY, 'Before shift'], [d.inShift, SHIFT, 'In shift'], [d.afterShift, AFTER, 'After shift'], [rest, 'var(--border)', 'Missing']] as [number, string, string][]).filter(([v]) => v > 0).map(([v, c, l]) => <i key={l} title={`${l} ${hm(v)}`} style={{ flex: v, background: c, borderRadius: 5 }} />)}</div>
        <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>{d.beforeShift > 0 && <Key c={EARLY}>Before shift <b>{hm(d.beforeShift)}</b></Key>}<Key c={SHIFT}>In shift <b>{hm(d.inShift)}</b></Key><Key c={AFTER}>After shift <b>{hm(d.afterShift)}</b></Key></div>
      </div>}
      {list.length > 0 && <div>
        <div className="small muted" style={{ marginBottom: 6 }}>The day</div>
        <div style={{ position: 'relative', height: 14, background: 'var(--border)', borderRadius: 4, marginBottom: 8 }}>{list.map((s, i) => <i key={i} title={`${fmtTime(s.in)} – ${s.out ? fmtTime(s.out) : 'now'}: ${KIND[s.type]?.[0]}, ${hm(s.minutes)}`} style={{ position: 'absolute', top: 0, bottom: 0, left: `${((t(s.in) - a) / whole) * 100}%`, width: `max(3px, calc(${((t(s.out) - t(s.in)) / whole) * 100}% - 2px))`, background: KIND[s.type]?.[1], borderRadius: 4 }} />)}</div>
        <VisitLines visits={d.visits} name={name} date={d.date} onDone={onDone || (() => {})} />
        {list.map((s, i) => <div key={i} className="row small" style={{ justifyContent: 'space-between', padding: '2px 0' }}><Key c={KIND[s.type]?.[1]}>{fmtTime(s.in)} – {s.out ? fmtTime(s.out) : 'now'}</Key><span><span className="muted">{KIND[s.type]?.[0]}</span> <b>{hm(s.minutes)}</b></span></div>)}
      </div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, alignContent: 'start' }}>{boxes.map(([l, I, v, c]) => <div key={l} className="row" style={{ gap: 8, padding: 8, borderRadius: 8, background: 'var(--bg)' }}><I size={16} color={v > 0 ? c : 'var(--muted)'} /><span><span className="small muted">{l}</span><br /><b style={{ color: v > 0 ? undefined : 'var(--muted)' }}>{hm(v)}</b></span></div>)}</div>
    </div>
  </div>;
}

/** Worked hours of each day (or month), in the shift and after it, against a full day. Click a bar to open it. */
export function HoursBars({ bars, need, picked, onPick }: { bars: { key: string; label: string; title: string; shift: number; after: number }[]; need: number; picked?: string; onPick: (k: string) => void }) {
  const top = Math.max(need, ...bars.map(b => b.shift + b.after)), H = 120;
  if (!bars.some(b => b.shift + b.after > 0)) return null;
  return <div style={{ marginTop: 14 }}>
    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}><b className="small">Hours worked</b><span className="row" style={{ gap: 14 }}><Key c={SHIFT}>In shift</Key><Key c={AFTER}>After shift</Key>{need > 0 && <span className="small muted">- - Full day {hm(need)}</span>}</span></div>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', height: H + 18 }}>
      {bars.map(b => { const all = b.shift + b.after; return <button key={b.key} disabled={!all} title={`${b.title}: ${hm(all)} worked, ${hm(b.shift)} in shift, ${hm(b.after)} after shift`} onClick={() => onPick(b.key)} style={{ flex: 1, minWidth: 0, height: '100%', border: 0, padding: 0, background: 'transparent', cursor: all ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center' }}>
        {b.after > 0 && <i style={{ width: 'min(24px, 70%)', height: Math.max(2, (b.after / top) * H - 2), background: AFTER, borderRadius: '4px 4px 0 0', marginBottom: b.shift > 0 ? 2 : 0 }} />}
        {b.shift > 0 && <i style={{ width: 'min(24px, 70%)', height: (b.shift / top) * H, background: SHIFT, borderRadius: b.after > 0 ? 0 : '4px 4px 0 0' }} />}
        <span style={{ height: 18, lineHeight: '18px', fontSize: 10, color: picked === b.key ? 'var(--text)' : 'var(--muted)', fontWeight: picked === b.key ? 700 : 400 }}>{b.label}</span></button>; })}
      {need > 0 && <i style={{ position: 'absolute', left: 0, right: 0, bottom: 18 + (need / top) * H, borderTop: '1.5px dashed var(--muted)', pointerEvents: 'none' }} />}
    </div>
  </div>;
}
