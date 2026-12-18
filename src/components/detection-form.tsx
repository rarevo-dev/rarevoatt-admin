'use client';
import { useState } from 'react';
import { Field } from '@/components/ui';

const DEF: Record<string, any> = { autoExit: true, autoReturn: true, afterShift: true, reverifyOnReturn: true, exitConfirmMinutes: 3, entryConfirmMinutes: 0, maxAccuracyM: 100, retryMinutes: 2 };
const YES: [string, string][] = [
  ['autoExit', 'Check out automatically when leaving the office'],
  ['autoReturn', 'Check in again automatically when coming back'],
  ['reverifyOnReturn', 'Ask for fingerprint, face or selfie on every return (the time counts either way)'],
  ['afterShift', 'Count additional time when someone comes back after the shift'],
];
const NUM: [string, string, string][] = [
  ['exitConfirmMinutes', 'Wait before leaving counts (min)', 'Just outside the area only. Clearly away (over 150 m) counts at once.'],
  ['entryConfirmMinutes', 'Wait before coming back counts (min)', '0 = at once'],
  ['maxAccuracyM', 'GPS must be exact to (metres)', 'Less exact positions cannot prove that someone left.'],
  ['retryMinutes', 'Phone checks its place every (min)', 'While checked in. Shorter uses more battery.'],
];

/** Detection settings of an office, or of a shift (`inherit`: empty values use the office's). */
export function DetectionForm({ value, onChange, inherit }: { value: any; onChange: (v: any) => void; inherit?: boolean }) {
  const [open, setOpen] = useState(false);
  const v = value || {}, set = (k: string, x: any) => { const n = { ...v }; if (x === '' || x === undefined) delete n[k]; else n[k] = x; onChange(n); };
  const own = Object.keys(v).length;
  return <div className="full" style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 12 }}>
    <button type="button" className="row" style={{ width: '100%', justifyContent: 'space-between', background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }} onClick={() => setOpen(o => !o)}><b>Automatic detection</b><span className="small muted">{own ? `${own} changed` : inherit ? 'Same as the office' : 'Standard'} · {open ? 'Hide' : 'Change'}</span></button>
    {open && <div className="form" style={{ marginTop: 10, gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))' }}>
      {YES.map(([k, l]) => <Field key={k} label={l}><select className="input" value={v[k] === undefined ? '' : String(v[k])} onChange={e => set(k, e.target.value === '' ? '' : e.target.value === 'true')}><option value="">{inherit ? 'Same as the office' : `Standard (${DEF[k] ? 'yes' : 'no'})`}</option><option value="true">Yes</option><option value="false">No</option></select></Field>)}
      {NUM.map(([k, l, hint]) => <Field key={k} label={l}><input className="input" type="number" min={0} placeholder={inherit ? 'Same as the office' : `Standard: ${DEF[k]}`} value={v[k] ?? ''} onChange={e => set(k, e.target.value)} /><span className="small muted">{hint}</span></Field>)}
    </div>}
  </div>;
}
