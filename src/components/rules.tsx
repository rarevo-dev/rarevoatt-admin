'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Field, Modal, useToast } from '@/components/ui';

const KEYS: [string, string, 'num' | 'bool', string][] = [
  ['breakMinutes', 'Allowed break per day (min)', 'num', ''],
  ['breakPaid', 'Allowed break is paid', 'bool', ''],
  ['maxExitMinutes', 'Alert when out longer than (min)', 'num', 'blank = no alert'],
  ['maxExitsPerDay', 'Alert after more exits than', 'num', 'blank = no limit'],
  ['wfhMonthlyLimit', 'Work-from-home days per month', 'num', 'blank = no limit'],
];

/** Admin: one employee's attendance rules (only ticked values differ from the shift / company values). */
export function RulesModal({ employee, onClose, onSaved }: { employee: { id: string; name: string }; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const { data } = useApi<any>(`/employees/${employee.id}/rules`);
  const [o, setO] = useState<any>(null);
  useEffect(() => { if (data) setO({ ...data.override }); }, [data]);
  const show = (v: any, k: string) => (k === 'breakPaid' ? (v ? 'paid' : 'unpaid') : v == null ? 'none' : String(v));
  async function save(body: any) {
    const clean = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, k === 'breakPaid' ? !!v : v === '' || v == null ? null : +(v as any)]));
    try { await api(`/employees/${employee.id}/rules`, { method: 'PUT', json: clean }); toast('Attendance rules saved'); onSaved?.(); onClose(); } catch (e: any) { toast(e.message, true); }
  }
  return <Modal title={`Attendance rules: ${employee.name}`} onClose={onClose} footer={<><button className="btn" onClick={() => save({})}>Use shift / company values</button><div style={{ flex: 1 }} /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!o} onClick={() => save(o)}>Save</button></>}>
    {!data || !o ? <div className="sk" /> : <div className="form">
      <p className="small muted full">Tick a value to change it for this employee only. Others follow their shift and company settings.</p>
      {KEYS.map(([k, label, type, hint]) => {
        const own = k in o;
        return <Field key={k} label={label}>
          {type === 'bool'
            ? <select className="input" disabled={!own} value={String(own ? !!o[k] : data.base[k])} onChange={e => setO({ ...o, [k]: e.target.value === 'true' })}><option value="true">Paid (only extra break is cut)</option><option value="false">Unpaid (all break is cut)</option></select>
            : <input className="input" type="number" min={0} placeholder={hint} disabled={!own} value={own ? o[k] ?? '' : data.base[k] ?? ''} onChange={e => setO({ ...o, [k]: e.target.value })} />}
          <label className="row small muted" style={{ gap: 4, marginTop: 4 }}><input type="checkbox" checked={own} onChange={e => { const x = { ...o }; if (e.target.checked) x[k] = data.base[k]; else delete x[k]; setO(x); }} />Change for this employee <span>(default: {show(data.base[k], k)})</span></label>
        </Field>;
      })}
    </div>}
  </Modal>;
}
