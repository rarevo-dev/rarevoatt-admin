'use client';
import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Field, useToast } from '@/components/ui';

export default function Settings() {
  const toast = useToast();
  const s = useApi<any>('/admin/settings'); const deps = useApi<any[]>('/departments'); const [dn, setDn] = useState(''); const rel = useApi<any[]>('/app/releases');
  const [form, setForm] = useState<any>({ photoRetentionDays: 90, companyName: 'Rarevo', autoCheckoutAfterMinutes: 0, extraHoursEndTime: '20:00', loginApprovalAfterLogout: true, extraHoursEnabled: true, absentUsesLeave: true, locationGapMinutes: 30, wfhMonthlyLimit: '', wfhRequiresCheckIn: true, alertLongExit: true, alertManyExits: true, autoCheckInMinutes: 15 });
  useEffect(() => { if (s.data) setForm((f: any) => ({ ...f, ...s.data, wfhMonthlyLimit: s.data.wfhMonthlyLimit ?? '' })); }, [s.data]);
  const [r, setR] = useState<any>({ platform: 'ANDROID', mandatory: false }); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  async function save() { try { await api('/admin/settings', { method: 'PUT', json: { ...form, photoRetentionDays: +form.photoRetentionDays, autoCheckoutAfterMinutes: +form.autoCheckoutAfterMinutes, locationGapMinutes: +form.locationGapMinutes, extraHoursGpsMinutes: +form.extraHoursGpsMinutes || 30, autoCheckInMinutes: +form.autoCheckInMinutes || 0, wfhMonthlyLimit: form.wfhMonthlyLimit === '' || form.wfhMonthlyLimit == null ? null : +form.wfhMonthlyLimit } }); toast('Settings saved'); } catch (e: any) { toast(e.message, true); } }
  async function upload() {
    const fd = new FormData(); Object.entries(r).forEach(([k, v]) => fd.append(k, String(v))); if (file) fd.append('file', file);
    setBusy(true); try { await api('/admin/releases', { method: 'POST', body: fd }); toast('Release published'); rel.reload(); setFile(null); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  return (<>
    <div className="page-head"><h1>Settings</h1></div>
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <div className="card"><div className="card-head"><h2>General</h2></div>
        <div className="form">
          <Field label="Company name"><input className="input" value={form.companyName || ''} onChange={e => setForm({ ...form, companyName: e.target.value })} /></Field>
          <Field label="Selfie retention (days, 0 = keep)"><input className="input" type="number" min={0} value={form.photoRetentionDays} onChange={e => setForm({ ...form, photoRetentionDays: e.target.value })} /></Field>
          <p className="small muted full">Expired selfies are deleted automatically every night. Attendance records are kept.</p>
          <Field label="Close forgotten check-outs after shift end (minutes)"><input className="input" type="number" min={0} value={form.autoCheckoutAfterMinutes} onChange={e => setForm({ ...form, autoCheckoutAfterMinutes: e.target.value })} /></Field>
          <p className="small muted full">Employees leaving the office after their shift are checked out by the app at that moment. If the phone never reports leaving, the day is closed at the shift end once this much time has passed (0 = right at the shift end).</p>
          <h3 className="full" style={{ marginTop: 8 }}>Logins</h3>
          <label className="row small full"><input type="checkbox" checked={form.loginApprovalAfterLogout !== false} onChange={e => setForm({ ...form, loginApprovalAfterLogout: e.target.checked })} />After logging out, an employee needs your approval to log in again (Devices & Logins)</label>
          <Field label="Test login for Google Play (Employee ID, blank = none)"><input className="input" value={form.reviewEmployeeCode || ''} placeholder="e.g. RVA0099" onChange={e => setForm({ ...form, reviewEmployeeCode: e.target.value.trim() })} /></Field>
          <p className="small muted full">Only for the test employee you give to Google: this one ID can log in on any phone without your approval. Never enter a real employee.</p>
          <h3 className="full" style={{ marginTop: 8 }}>Office area tracking</h3>
          <p className="small muted full">Leaving the office area during the shift starts a break automatically (or client visit time); coming back ends it. Leaving after the shift checks out.</p>
          <label className="row small full"><input type="checkbox" checked={form.extraHoursEnabled !== false} onChange={e => setForm({ ...form, extraHoursEnabled: e.target.checked })} />Additional hours: after check-out, after the shift ends, employees can tap "Start additional hours" at the office (or come back). During the shift they check in again instead</label>
          <Field label="Additional hours end automatically at"><input className="input" type="time" value={form.extraHoursEndTime || '20:00'} onChange={e => setForm({ ...form, extraHoursEndTime: e.target.value })} /></Field>
          <p className="small muted full">Additional hours end at this time at the latest.</p>
          <Field label="End additional hours when no location from the office for (minutes)"><input className="input" type="number" min={5} value={form.extraHoursGpsMinutes ?? 30} onChange={e => setForm({ ...form, extraHoursGpsMinutes: e.target.value })} /></Field>
          <p className="small muted full">Additional hours (and an Android day kept open after the shift) only count while the phone keeps sending GPS or office WiFi from the office. No report for this long: they end at the last time the phone was seen in the office.</p>
          <Field label="Alert when the web app sends no location for (minutes, 0 = off)"><input className="input" type="number" min={0} value={form.locationGapMinutes} onChange={e => setForm({ ...form, locationGapMinutes: e.target.value })} /></Field>
          <p className="small muted full">iPhone web app: browsers stop sending location when the app is closed or the phone is locked. You get an alert so you know leaving could not be detected.</p>
          <label className="row small full"><input type="checkbox" checked={form.mustVerifyCheckIn !== false} onChange={e => setForm({ ...form, mustVerifyCheckIn: e.target.checked })} />The morning check-in must be confirmed with fingerprint, face or selfie. Nobody is checked in without it: they are reminded, and you see who arrived but did not confirm.</label>
          <label className="row small full"><input type="checkbox" checked={form.overtimeApproval !== false} onChange={e => setForm({ ...form, overtimeApproval: e.target.checked })} />Time beyond the full day needs your approval (Live Attendance, To check). Time that completes the full day always counts.</label>
          {form.overtimeApproval !== false && <Field label="Ask for approval from (minutes beyond the full day)"><input className="input" type="number" min={1} value={form.overtimeMinMinutes ?? 15} onChange={e => setForm({ ...form, overtimeMinMinutes: +e.target.value || 15 })} /></Field>}
          {form.mustVerifyCheckIn === false && <Field label="Check in automatically if not confirmed within (minutes, 0 = off)"><input className="input" type="number" min={0} value={form.autoCheckInMinutes ?? 1} onChange={e => setForm({ ...form, autoCheckInMinutes: e.target.value })} /></Field>}
          <p className="small muted full">When the phone reaches the office the employee is asked to confirm with fingerprint, face, phone password or selfie, and the arrival time is used. {form.mustVerifyCheckIn === false ? 'If they don\'t confirm in time, they are checked in at their arrival time and the day is marked "Not verified". Not on weekly offs, holidays or leave days.' : 'The arrival time is kept for up to 3 hours.'} GPS, waiting times and automatic check-out are set per office (Office Locations) or per shift.</p>
          <label className="row small full"><input type="checkbox" checked={form.exitIsCheckout !== false} onChange={e => setForm({ ...form, exitIsCheckout: e.target.checked })} />Leaving the office during the day counts as checked out (time out is not work); coming back checks in again automatically.</label>
          <Field label="Check-ins allowed per day (blank = no limit)"><input className="input" type="number" min={1} max={50} value={form.maxCheckInsPerDay || ''} onChange={e => setForm({ ...form, maxCheckInsPerDay: e.target.value === '' ? 0 : Math.max(1, Math.round(+e.target.value) || 1) })} /></Field>
          <p className="small muted full">The morning check-in and every return during the shift count. After the last one, coming back is not counted as work and you see it under Live Attendance, To check. Time after the shift has no limit.</p>
          <h3 className="full" style={{ marginTop: 8 }}>Attendance rules</h3>
          <p className="small muted full">Allowed break, paid or unpaid break, exit alerts and the "ignore short exits" time are set per shift (Shifts & Working Hours) and can be changed for one employee on their page.</p>
          <label className="row small full"><input type="checkbox" checked={form.lateCoverEvening !== false} onChange={e => setForm({ ...form, lateCoverEvening: e.target.checked })} />Late arrival can be covered: someone who comes late but stays on until they have worked a full day (until midnight at the latest) is marked Present, not Late</label>
          <label className="row small full"><input type="checkbox" checked={form.alertLongExit !== false} onChange={e => setForm({ ...form, alertLongExit: e.target.checked })} />Alert (you and the employee) when someone is out of the office longer than their shift allows</label>
          <label className="row small full"><input type="checkbox" checked={form.alertManyExits !== false} onChange={e => setForm({ ...form, alertManyExits: e.target.checked })} />Alert when someone leaves the office more times than their shift allows</label>
          <label className="row small full"><input type="checkbox" checked={form.lopFromShortage !== false} onChange={e => setForm({ ...form, lopFromShortage: e.target.checked })} />Missing hours of a Late or Half day are loss-of-pay hours in the reports. Off: they are only shown as remaining hours. (Unpaid absence and leave always count. No salary is calculated.)</label>
          <h3 className="full" style={{ marginTop: 8 }}>Work from home</h3>
          <Field label="Work-from-home days per month (blank = no limit)"><input className="input" type="number" min={0} max={31} value={form.wfhMonthlyLimit} onChange={e => setForm({ ...form, wfhMonthlyLimit: e.target.value })} /></Field>
          <p className="small muted full">Approved and waiting days count. You can still approve more; employees can't ask beyond the limit. Change it for one employee on their page.</p>
          <label className="row small full"><input type="checkbox" checked={form.wfhRequiresCheckIn !== false} onChange={e => setForm({ ...form, wfhRequiresCheckIn: e.target.checked })} />On work-from-home days employees check in and out from home (selfie / fingerprint, no office area); hours are counted. Off: the day is just marked work from home.</label>
          <h3 className="full" style={{ marginTop: 8 }}>Leave</h3>
          <label className="row small full"><input type="checkbox" checked={form.absentUsesLeave !== false} onChange={e => setForm({ ...form, absentUsesLeave: e.target.checked })} />Absent days use one leave when the month has one left; otherwise loss of pay</label>
          <div className="full"><button className="btn primary" onClick={save}>Save settings</button></div>
        </div></div>
      <div className="card"><div className="card-head"><h2>Departments</h2></div>
        <div className="row" style={{ marginBottom: 10 }}><input className="input" placeholder="New department, e.g. Sales" value={dn} onChange={e => setDn(e.target.value)} /><button className="btn primary" disabled={!dn} onClick={async () => { try { await api('/departments', { method: 'POST', json: { name: dn } }); setDn(''); deps.reload(); toast('Department added'); } catch (e: any) { toast(e.message, true); } }}>Add</button></div>
        <div className="table-wrap"><table><thead><tr><th>Department</th><th>Employees</th><th></th></tr></thead><tbody>{deps.data?.length ? deps.data.map(d => <tr key={d.id}><td>{d.name}</td><td>{d._count?.employees ?? 0}</td><td style={{ textAlign: 'right' }}><button className="btn sm" onClick={async () => { const n = prompt('Rename department', d.name); if (n) { await api(`/departments/${d.id}`, { method: 'PATCH', json: { name: n } }); deps.reload(); } }}>Rename</button> <button className="btn sm danger" onClick={async () => { if (confirm(`Delete ${d.name}? Its employees will have no department.`)) { await api(`/departments/${d.id}`, { method: 'DELETE' }); deps.reload(); } }}>Delete</button></td></tr>) : <tr><td colSpan={3} className="muted">No departments yet</td></tr>}</tbody></table></div>
      </div>
      <div className="card"><div className="card-head"><h2>Mobile app releases</h2><a className="btn sm" href="/download" target="_blank">Open download page</a></div>
        <div className="form">
          <Field label="Platform"><select className="input" value={r.platform} onChange={e => setR({ ...r, platform: e.target.value })}><option value="ANDROID">Android (APK)</option><option value="IOS">iOS (TestFlight / App Store link)</option></select></Field>
          <Field label="Version"><input className="input" placeholder="1.0.1" value={r.version || ''} onChange={e => setR({ ...r, version: e.target.value })} /></Field>
          <Field label="Build number"><input className="input" type="number" placeholder="2" value={r.buildNumber || ''} onChange={e => setR({ ...r, buildNumber: e.target.value })} /></Field>
          <Field label="Force update"><select className="input" value={String(r.mandatory)} onChange={e => setR({ ...r, mandatory: e.target.value === 'true' })}><option value="false">Optional</option><option value="true">Mandatory</option></select></Field>
          {r.platform === 'ANDROID' ? <Field label="APK file" full><input className="input" style={{ paddingTop: 5 }} type="file" accept=".apk" onChange={e => setFile(e.target.files?.[0] || null)} /></Field> : <Field label="TestFlight / App Store URL" full><input className="input" value={r.storeUrl || ''} onChange={e => setR({ ...r, storeUrl: e.target.value })} /></Field>}
          <Field label="What's new" full><textarea className="input" rows={3} value={r.notes || ''} onChange={e => setR({ ...r, notes: e.target.value })} /></Field>
          <div className="full"><button className="btn primary" disabled={busy || !r.version || !r.buildNumber} onClick={upload}><Upload size={15} />{busy ? 'Uploading…' : 'Publish release'}</button></div>
        </div>
        <p className="small muted" style={{ margin: '10px 0' }}>Releases are normally published automatically by GitHub Actions when the mobile repo is tagged.</p>
        <div className="table-wrap"><table><thead><tr><th>Platform</th><th>Version</th><th>Build</th><th>Type</th><th>Date</th></tr></thead><tbody>{rel.data?.map(x => <tr key={x.id}><td>{x.platform}</td><td>{x.version}</td><td>{x.buildNumber}</td><td>{x.mandatory ? 'Mandatory' : 'Optional'}</td><td>{fmtDT(x.createdAt)}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  </>);
}
