'use client';
import { useState } from 'react';
import { Plus, Pencil, Trash2, Bell, Download, X } from 'lucide-react';
import { api, fmtDate, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Empty, Field, Modal, useToast } from '@/components/ui';

const KINDS: Record<string, [string, string]> = { CELEBRATION: ['🎉 Celebration', '#D98A1A'], EVENT: ['📅 Event', '#2F7FC1'], ANNOUNCEMENT: ['📢 Announcement', '#8A5CC2'] };
export const EFFECTS: [string, string][] = [['', 'Chosen by the app'], ['CONFETTI', '🎊 Confetti burst'], ['FIREWORKS', '🎆 Fireworks'], ['FLOWERS', '🌸 Falling flowers'], ['SNOW', '❄️ Snow'], ['BALLOONS', '🎈 Balloons'], ['HEARTS', '💖 Hearts'], ['NONE', 'No animation']];
const PICKS = ['🎉', '🎊', '🎄', '🎅', '🪔', '🎆', '🌸', '💐', '🎂', '🎈', '🇮🇳', '🪁', '🎨', '🌙', '🙏', '🍰', '🏆', '📢', '❤️', '⭐'];
/** The greeting pop-up in the app: a big emoji and an animation. */
export function GreetingLook({ v, set }: { v: { emoji?: string; effect?: string }; set: (x: any) => void }) {
  return <div className="full" style={{ display: 'grid', gap: 6, padding: 10, borderRadius: 6, background: 'var(--bg)' }}>
    <b className="small">Greeting pop-up in the app</b>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 34, lineHeight: 1 }}>{v.emoji || '✨'}</span>
      <input className="input" style={{ width: 110 }} aria-label="Emoji" placeholder="Emoji" value={v.emoji || ''} onChange={e => set({ emoji: e.target.value })} />
      <select className="input" style={{ width: 190 }} aria-label="Animation" value={v.effect || ''} onChange={e => set({ effect: e.target.value })}>{EFFECTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
    </div>
    <div className="row" style={{ gap: 2, flexWrap: 'wrap' }}>{PICKS.map(x => <button key={x} type="button" className="icon-btn" style={{ fontSize: 20 }} title="Use this emoji" onClick={() => set({ emoji: x })}>{x}</button>)}</div>
    <span className="small muted">Empty = the app chooses from the name (Christmas 🎄 with snow, Diwali 🪔 with fireworks, Holi 🎨, New Year 🎆 …).</span>
  </div>;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const wd = (d: string) => new Date(d.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short' });
/** ISO instant → value for <input type="datetime-local"> in the browser's time. */
const toLocal = (iso?: string | null) => { if (!iso) return ''; const d = new Date(iso); return new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

/** Holidays (company list + India's official list to pick from) and scheduled events with reminders. */
export function HolidaysTab() {
  const toast = useToast();
  const [year, setYear] = useState(new Date().getFullYear());
  const hols = useApi<any[]>(`/leave/holidays?year=${year}`, [year]);
  const events = useApi<any[]>(`/events?year=${year}`, [year]);
  const [official, setOfficial] = useState(false);
  const [hm, setHm] = useState<any>(null); // add / edit holiday
  const [em, setEm] = useState<any>(null); // add / edit event

  async function saveHoliday() {
    try {
      if (hm.id) await api(`/leave/holidays/${hm.id}`, { method: 'PATCH', json: { name: hm.name, date: hm.dates[0], emoji: hm.emoji || '', effect: hm.effect || '' } });
      else { const r = await api('/leave/holidays/bulk', { method: 'POST', json: { items: hm.dates.filter(Boolean).map((date: string) => ({ name: hm.name, date, emoji: hm.emoji || undefined, effect: hm.effect || undefined })) } }); if (r.skipped) toast(`${r.added} added, ${r.skipped} date(s) were already holidays`); }
      setHm(null); hols.reload(); toast('Saved');
    } catch (e: any) { toast(e.message, true); }
  }
  async function saveEvent() {
    try {
      const json = { title: em.title, note: em.note || '', date: em.date, kind: em.kind, popup: em.popup, emoji: em.emoji || '', effect: em.effect || '', remindAt: em.remind ? new Date(em.remind).toISOString() : null };
      await api(em.id ? `/events/${em.id}` : '/events', { method: em.id ? 'PATCH' : 'POST', json });
      setEm(null); events.reload(); toast(em.remind ? 'Saved. The reminder goes to everyone at the set time.' : 'Saved');
    } catch (e: any) { toast(e.message, true); }
  }
  const newEvent = (date = '') => setEm({ title: '', note: '', date, kind: 'CELEBRATION', popup: true, remind: date ? `${date}T09:00` : '' });

  return <>
    <div className="row" style={{ marginBottom: 12, gap: 6, flexWrap: 'wrap' }}>
      <button className="btn sm" onClick={() => setYear(y => y - 1)}>‹</button><b style={{ minWidth: 44, textAlign: 'center' }}>{year}</b><button className="btn sm" onClick={() => setYear(y => y + 1)}>›</button>
      <button className="btn primary" onClick={() => setOfficial(true)}><Download size={15} />Official holidays {year}</button>
      <button className="btn" onClick={() => setHm({ name: '', dates: [''] })}><Plus size={15} />Add holiday</button>
      <button className="btn" onClick={() => newEvent()}><Plus size={15} />Add event / celebration</button>
    </div>

    <div className="card" style={{ marginBottom: 14 }}>
      <div className="card-head"><h3>Company holidays {year}</h3><span className="small muted">{hols.data?.length ?? 0} days. Employees see only these. Holidays and weekly offs never count as leave, and the app shows a greeting that day.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Day</th><th>Holiday</th><th></th></tr></thead><tbody>
        {hols.data?.length ? hols.data.map(h => <tr key={h.id}><td>{fmtDate(h.date)}</td><td className="muted">{wd(h.date)}</td><td>{h.name}</td><td><div className="row" style={{ gap: 4 }}>
          <button className="icon-btn" title="Add a reminder for this day" onClick={() => setEm({ title: h.name, note: 'Holiday: office closed', date: String(h.date).slice(0, 10), kind: 'CELEBRATION', popup: false, remind: `${String(h.date).slice(0, 10)}T08:00` })}><Bell size={15} /></button>
          <button className="icon-btn" title="Edit" onClick={() => setHm({ id: h.id, name: h.name, dates: [String(h.date).slice(0, 10)], emoji: h.emoji || '', effect: h.effect || '' })}><Pencil size={15} /></button>
          <button className="icon-btn" title="Delete" onClick={async () => { if (!confirm(`Delete ${h.name}?`)) return; await api(`/leave/holidays/${h.id}`, { method: 'DELETE' }); hols.reload(); }}><Trash2 size={15} /></button>
        </div></td></tr>) : <tr><td colSpan={4}><Empty text="No holidays yet. Pick them from the official list." /></td></tr>}
      </tbody></table></div>
    </div>

    <div className="card">
      <div className="card-head"><h3>Events & celebrations {year}</h3><span className="small muted">Shown on the app's home page and calendar. A reminder sends a notification to every employee at the set time.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Event</th><th>Kind</th><th>Greeting pop-up</th><th>Reminder</th><th></th></tr></thead><tbody>
        {events.data?.length ? events.data.map(e => <tr key={e.id}><td>{fmtDate(e.date)} <span className="muted small">{wd(e.date)}</span></td><td><b style={{ fontWeight: 500 }}>{e.title}</b>{e.note && <div className="small muted">{e.note}</div>}</td>
          <td><span className="badge" style={{ background: KINDS[e.kind]?.[1] + '22', color: KINDS[e.kind]?.[1] }}>{KINDS[e.kind]?.[0] || e.kind}</span></td>
          <td>{e.popup ? 'Yes' : 'No'}</td>
          <td className="small">{e.remindAt ? <>{fmtDT(e.remindAt)} <span className={e.remindSent ? 'muted' : ''}>{e.remindSent ? '(sent)' : '(scheduled)'}</span></> : <span className="muted">None</span>}</td>
          <td><div className="row" style={{ gap: 4 }}>
            <button className="icon-btn" title="Edit" onClick={() => setEm({ ...e, date: String(e.date).slice(0, 10), remind: toLocal(e.remindAt) })}><Pencil size={15} /></button>
            <button className="icon-btn" title="Delete" onClick={async () => { if (!confirm(`Delete ${e.title}?`)) return; await api(`/events/${e.id}`, { method: 'DELETE' }); events.reload(); }}><Trash2 size={15} /></button>
          </div></td></tr>) : <tr><td colSpan={6}><Empty text="No events yet" /></td></tr>}
      </tbody></table></div>
    </div>

    {official && <OfficialModal year={year} onClose={() => setOfficial(false)} onAdded={() => hols.reload()} onEvent={(name, date) => { setOfficial(false); setEm({ title: name, note: '', date, kind: 'CELEBRATION', popup: true, remind: `${date}T09:00` }); }} />}

    {hm && <Modal title={hm.id ? 'Edit holiday' : 'Add holiday'} onClose={() => setHm(null)} footer={<><button className="btn" onClick={() => setHm(null)}>Cancel</button><button className="btn primary" disabled={!hm.name || !hm.dates.some(Boolean)} onClick={saveHoliday}>Save</button></>}>
      <div className="form">
        <Field label="Name" full><input className="input" value={hm.name} onChange={e => setHm({ ...hm, name: e.target.value })} placeholder="e.g. Diwali" /></Field>
        {hm.dates.map((d: string, i: number) => <Field key={i} label={hm.id ? 'Date' : `Date ${i + 1}`}><div className="row" style={{ gap: 4 }}><input className="input" type="date" value={d} onChange={e => { const x = [...hm.dates]; x[i] = e.target.value; setHm({ ...hm, dates: x }); }} />{hm.dates.length > 1 && <button className="icon-btn" onClick={() => setHm({ ...hm, dates: hm.dates.filter((_: any, j: number) => j !== i) })}><X size={15} /></button>}</div></Field>)}
        {!hm.id && <div className="full"><button className="btn sm" onClick={() => setHm({ ...hm, dates: [...hm.dates, ''] })}><Plus size={13} />Another date</button> <span className="small muted">For holidays of more than one day.</span></div>}
        <GreetingLook v={hm} set={x => setHm({ ...hm, ...x })} />
      </div>
    </Modal>}

    {em && <Modal title={em.id ? 'Edit event' : 'Add event / celebration'} onClose={() => setEm(null)} footer={<><button className="btn" onClick={() => setEm(null)}>Cancel</button><button className="btn primary" disabled={!em.title || !em.date} onClick={saveEvent}>Save</button></>}>
      <div className="form">
        <Field label="Name" full><input className="input" value={em.title} onChange={e => setEm({ ...em, title: e.target.value })} placeholder="e.g. Team lunch, Diwali celebration" /></Field>
        <Field label="Kind"><select className="input" value={em.kind} onChange={e => setEm({ ...em, kind: e.target.value })}>{Object.entries(KINDS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Date"><input className="input" type="date" value={em.date} onChange={e => setEm({ ...em, date: e.target.value })} /></Field>
        <Field label="Message (optional)" full><textarea className="input" rows={3} value={em.note || ''} onChange={e => setEm({ ...em, note: e.target.value })} placeholder="Shown in the app and in the reminder" /></Field>
        <Field label="Reminder to everyone at"><input className="input" type="datetime-local" value={em.remind || ''} onChange={e => setEm({ ...em, remind: e.target.value })} /></Field>
        <Field label=" "><label className="row" style={{ gap: 6 }}><input type="checkbox" checked={!!em.popup} onChange={e => setEm({ ...em, popup: e.target.checked })} />Show a greeting pop-up in the app that day</label></Field>
        {em.popup && <GreetingLook v={em} set={x => setEm({ ...em, ...x })} />}
        <p className="small muted full">Leave the reminder empty for no notification. Changing the time sends it again at the new time.</p>
      </div>
    </Modal>}
  </>;
}

/** India's official holidays for the year (from Google's public holiday calendar). Tick the ones the office takes. */
function OfficialModal({ year, onClose, onAdded, onEvent }: { year: number; onClose: () => void; onAdded: () => void; onEvent: (name: string, date: string) => void }) {
  const toast = useToast();
  const list = useApi<any[]>(`/leave/holidays/official?year=${year}`, [year]);
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const key = (h: any) => h.date + '|' + h.name;
  const shown = (list.data || []).filter(h => all || h.type === 'Public holiday');
  const picked = shown.filter(h => sel[key(h)] && !h.added);
  async function add() {
    try { const r = await api('/leave/holidays/bulk', { method: 'POST', json: { items: picked.map(h => ({ name: h.name, date: h.date })) } }); toast(`${r.added} holiday(s) added${r.skipped ? `, ${r.skipped} skipped (date already a holiday)` : ''}`); onAdded(); list.reload(); setSel({}); } catch (e: any) { toast(e.message, true); }
  }
  const byMonth = MONTHS.map((m, i) => [m, shown.filter(h => +h.date.slice(5, 7) === i + 1)] as const).filter(([, l]) => l.length);
  return <Modal wide title={`Official holidays in India ${year}`} onClose={onClose} footer={<><span className="small muted" style={{ marginRight: 'auto' }}>{picked.length} selected</span><button className="btn" onClick={onClose}>Close</button><button className="btn primary" disabled={!picked.length} onClick={add}>Make {picked.length || ''} company holiday{picked.length === 1 ? '' : 's'}</button></>}>
    <div className="row" style={{ gap: 14, marginBottom: 10, flexWrap: 'wrap' }}>
      <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />Also show festivals and observances</label>
      <button className="btn sm" onClick={() => setSel(Object.fromEntries(shown.filter(h => !h.added).map(h => [key(h), true])))}>Select all</button>
      <button className="btn sm" onClick={() => setSel({})}>Clear</button>
      <span className="small muted">Only the ones you add become holidays for employees. Use 🎉 to turn a festival into a celebration with a reminder instead.</span>
    </div>
    {list.loading && !list.data ? <div className="sk" /> : list.error ? <Empty text={String(list.error)} /> : !shown.length ? <Empty text="Nothing listed for this year yet" /> :
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
        {byMonth.map(([m, l]) => <div key={m} className="card" style={{ padding: 10 }}><b className="small">{m} {year}</b>
          {l.map(h => <label key={key(h)} className="row" style={{ gap: 8, padding: '5px 0', borderTop: '1px solid var(--border)', opacity: h.added ? .6 : 1, alignItems: 'flex-start' }}>
            <input type="checkbox" disabled={h.added} checked={h.added || !!sel[key(h)]} onChange={e => setSel({ ...sel, [key(h)]: e.target.checked })} style={{ marginTop: 3 }} />
            <span style={{ width: 54 }} className="small"><b>{+h.date.slice(8)}</b> {wd(h.date)}</span>
            <span style={{ flex: 1 }} className="small">{h.name}<br /><span className="muted" style={{ fontSize: 11 }}>{h.added ? 'Company holiday ✓' : h.type}</span></span>
            <button className="icon-btn" title="Add as a celebration with a reminder" onClick={e => { e.preventDefault(); onEvent(h.name, h.date); }}>🎉</button>
          </label>)}
        </div>)}
      </div>}
  </Modal>;
}
