'use client';
import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Field, useToast } from '@/components/ui';

export default function Settings() {
  const toast = useToast();
  const s = useApi<any>('/admin/settings'); const rel = useApi<any[]>('/app/releases');
  const [form, setForm] = useState<any>({ photoRetentionDays: 90, companyName: 'Rarevo' });
  useEffect(() => { if (s.data) setForm((f: any) => ({ ...f, ...s.data })); }, [s.data]);
  const [r, setR] = useState<any>({ platform: 'ANDROID', mandatory: false }); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  async function save() { try { await api('/admin/settings', { method: 'PUT', json: { ...form, photoRetentionDays: +form.photoRetentionDays } }); toast('Settings saved'); } catch (e: any) { toast(e.message, true); } }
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
          <div className="full"><button className="btn primary" onClick={save}>Save settings</button></div>
        </div></div>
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
