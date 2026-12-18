'use client';
import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { DetectionForm } from '@/components/detection-form';
import { Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEF = { name: '', officeOpen: '09:00', officeClose: '18:00', startTime: '09:30', endTime: '18:30', graceMinutes: 10, lateAfterMinutes: 10, breakMinutes: 60, minWorkMinutes: 480, halfDayMinutes: 240, overtimeAfterMin: 540, weeklyOffDays: [0], exitDelayMinutes: 15, breakPaid: true, maxExitMinutes: 30, maxExitsPerDay: '', checkoutSelfie: false, allowManual: true, verifyMethod: 'EITHER', autoArrivalTime: true };

export default function Shifts() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any[]>('/shifts'); const offices = useApi<any[]>('/offices');
  const [s, setS] = useState<any>(null);
  const num = ['graceMinutes', 'lateAfterMinutes', 'breakMinutes', 'minWorkMinutes', 'halfDayMinutes', 'overtimeAfterMin', 'exitDelayMinutes'];
  async function save() {
    const body: any = { ...s }; num.forEach(k => (body[k] = +body[k]));
    for (const k of ['maxExitMinutes', 'maxExitsPerDay']) body[k] = body[k] === '' || body[k] == null ? null : +body[k]; delete body.id; delete body.office; delete body._count; body.officeId = body.officeId || null;
    try { await api(s.id ? `/shifts/${s.id}` : '/shifts', { method: s.id ? 'PATCH' : 'POST', json: body }); toast('Shift saved'); setS(null); reload(); } catch (e: any) { toast(e.message, true); }
  }
  const N = (k: string, l: string, hint: string) => <Field label={l}><input className="input" type="number" min={0} placeholder={hint} value={s[k] ?? ''} onChange={e => setS({ ...s, [k]: e.target.value })} /></Field>;
  const T = (k: string, l: string, type = 'time') => <Field label={l}><input className="input" type={type} value={s[k]} onChange={e => setS({ ...s, [k]: e.target.value })} /></Field>;
  return (<>
    <div className="page-head"><h1>Shifts & Working Hours</h1><button className="btn primary" onClick={() => setS({ ...DEF })}><Plus size={15} />Add shift</button></div>
    <div className="table-wrap"><table><thead><tr><th>Shift</th><th>Office</th><th>Office hours</th><th>Shift</th><th>Grace</th><th>Break</th><th>Min. work</th><th>Weekly off</th><th>Verification</th><th>Employees</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={10} /> : data?.length ? data.map(x => <tr key={x.id}><td style={{ fontWeight: 500 }}>{x.name}</td><td>{x.office?.name || 'All'}</td><td>{x.officeOpen}–{x.officeClose}</td><td>{x.startTime}–{x.endTime}</td><td>{x.graceMinutes}m</td><td>{x.breakMinutes}m{x.breakPaid === false ? ' unpaid' : ''}</td><td>{Math.round(x.minWorkMinutes / 60 * 10) / 10}h</td><td>{x.weeklyOffDays.map((d: number) => DAYS[d]).join(', ') || '–'}</td><td>{({ EITHER: 'Finger/Face or Selfie', BIOMETRIC: 'Finger/Face', SELFIE: 'Selfie' } as any)[x.verifyMethod] || '–'}</td><td>{x._count.employees}</td><td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="Edit" onClick={() => setS(x)}><Pencil size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={async () => {
          if (!confirm(`Delete shift "${x.name}"?\n\n${x._count.employees} employee(s) will have no shift until you assign another. This cannot be undone.`)) return;
          try { await api(`/shifts/${x.id}`, { method: 'DELETE' }); toast('Shift deleted'); reload(); } catch (e: any) { toast(e.message, true); }
        }}><Trash2 size={15} /></button></div></td></tr>) : <tr><td colSpan={11}><Empty text="No shifts yet" /></td></tr>}</tbody></table></div>
    {s && <Modal wide title={s.id ? 'Edit shift' : 'Add shift'} onClose={() => setS(null)} footer={<><button className="btn" onClick={() => setS(null)}>Cancel</button><button className="btn primary" disabled={!s.name} onClick={save}>Save</button></>}>
      <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))' }}>
        <Field label="Shift name"><input className="input" value={s.name} onChange={e => setS({ ...s, name: e.target.value })} /></Field>
        <Field label="Office"><select className="input" value={s.officeId || ''} onChange={e => setS({ ...s, officeId: e.target.value })}><option value="">All offices</option>{offices.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
        {T('officeOpen', 'Office opening')}{T('officeClose', 'Office closing')}{T('startTime', 'Shift start')}{T('endTime', 'Shift end')}
        {T('graceMinutes', 'Grace period (min)', 'number')}{T('lateAfterMinutes', 'Late after (min)', 'number')}{T('breakMinutes', 'Allowed break per day (min)', 'number')}
        <Field label="Allowed break is"><select className="input" value={String(s.breakPaid ?? true)} onChange={e => setS({ ...s, breakPaid: e.target.value === 'true' })}><option value="true">Paid (counts as work; only extra break is cut)</option><option value="false">Unpaid (all break is cut)</option></select></Field>
        {N('maxExitMinutes', 'Alert when out longer than (min)', 'blank = no alert')}{N('maxExitsPerDay', 'Alert after more exits than', 'blank = no limit')}
        {T('minWorkMinutes', 'Minimum work (min)', 'number')}{T('halfDayMinutes', 'Half-day below (min)', 'number')}
        {T('exitDelayMinutes', 'Ignore exits shorter than (min)', 'number')}
        <Field label="Check-in verification"><select className="input" value={s.verifyMethod || 'EITHER'} onChange={e => setS({ ...s, verifyMethod: e.target.value })}><option value="EITHER">Fingerprint / Face OR Selfie (employee chooses)</option><option value="BIOMETRIC">Fingerprint / Face unlock only</option><option value="SELFIE">Selfie only</option></select></Field>
        <Field label="Check-in time"><select className="input" value={String(s.autoArrivalTime ?? true)} onChange={e => setS({ ...s, autoArrivalTime: e.target.value === 'true' })}><option value="true">Auto: time phone arrived at office</option><option value="false">Time employee confirms</option></select></Field>
        <Field label="Check-out confirmation"><select className="input" value={String(s.checkoutSelfie)} onChange={e => setS({ ...s, checkoutSelfie: e.target.value === 'true' })}><option value="false">Simple confirm</option><option value="true">Same as check-in verification</option></select></Field>
        <Field label="Manual check-in fallback"><select className="input" value={String(s.allowManual)} onChange={e => setS({ ...s, allowManual: e.target.value === 'true' })}><option value="true">Allowed (admin)</option><option value="false">Disabled</option></select></Field>
        <DetectionForm inherit value={s.detection} onChange={v => setS({ ...s, detection: v })} />
        <Field label="Weekly off days" full><div className="row" style={{ flexWrap: 'wrap' }}>{DAYS.map((d, i) => <label key={d} className="row small" style={{ gap: 4 }}><input type="checkbox" checked={s.weeklyOffDays.includes(i)} onChange={e => setS({ ...s, weeklyOffDays: e.target.checked ? [...s.weeklyOffDays, i] : s.weeklyOffDays.filter((x: number) => x !== i) })} />{d}</label>)}</div></Field>
      </div>
    </Modal>}
  </>);
}
