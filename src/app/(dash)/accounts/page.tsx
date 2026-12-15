'use client';
import { useState } from 'react';
import { Plus, Pencil, LogOut, Monitor } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

export default function Accounts() {
  const toast = useToast();
  const acc = useApi<any[]>('/admin/accounts'); const offices = useApi<any[]>('/offices'); const audit = useApi<any[]>('/admin/audit?take=100');
  const [a, setA] = useState<any>(null); const [sessFor, setSessFor] = useState<any>(null);
  const sess = useApi<any[]>('/admin/sessions');
  async function logoutSession(s: any) {
    if (!confirm(`Log ${s.admin.name} out of ${s.device || 'this device'}?`)) return;
    try { await api(`/admin/sessions/${s.id}/logout`, { method: 'POST' }); toast(`Logged out of ${s.device || 'that device'}`); sess.reload(); acc.reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function logoutAll(x: any) {
    if (!confirm(`Log ${x.name} out of every device${x.id === me ? ' except this one' : ''}?`)) return;
    try { const r = await api(`/admin/accounts/${x.id}/logout-all`, { method: 'POST' }); toast(`${r.loggedOut} device(s) logged out`); sess.reload(); acc.reload(); } catch (e: any) { toast(e.message, true); }
  }
  const me = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('rva_admin') || '{}').id : undefined;
  async function save() {
    try { await api(a.id ? `/admin/accounts/${a.id}` : '/admin/accounts', { method: a.id ? 'PATCH' : 'POST', json: { name: a.name, email: a.email, role: a.role, password: a.password || undefined, active: a.active, officeIds: a.officeIds } }); toast('Account saved'); setA(null); acc.reload(); } catch (e: any) { toast(e.message, true); }
  }
  if (acc.error) return <><h1>Account Management</h1><div className="card" style={{ marginTop: 12 }}><Empty text="Only super admins can manage admin accounts." /></div></>;
  return (<>
    <div className="page-head"><h1>Account Management</h1><button className="btn primary" onClick={() => setA({ role: 'ADMIN', active: true, officeIds: [] })}><Plus size={15} />Add admin</button></div>
    <div className="table-wrap" style={{ marginBottom: 16 }}><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Office scope</th><th>Logged in on</th><th>Status</th><th></th></tr></thead>
      <tbody>{acc.loading && !acc.data ? <SkeletonRows cols={7} rows={3} /> : acc.data?.map(x => <tr key={x.id}><td style={{ fontWeight: 500 }}>{x.name}</td><td>{x.email}</td><td>{x.role.replace('_', ' ')}</td><td>{x.role === 'SUPER_ADMIN' || !x.offices.length ? 'All offices' : x.offices.map((o: any) => o.name).join(', ')}</td><td><button className="btn sm" onClick={() => setSessFor(x)}><Monitor size={13} />{x._count?.sessions ?? 0} device{x._count?.sessions === 1 ? '' : 's'}</button></td><td><Badge v={x.active ? 'PRESENT' : 'ABSENT'} label={x.active ? 'Active' : 'Disabled'} /></td><td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="Edit" onClick={() => setA({ ...x, officeIds: x.offices.map((o: any) => o.id) })}><Pencil size={15} /></button>{x._count?.sessions > 0 && <button className="icon-btn" title="Log out all devices" style={{ color: 'var(--danger)' }} onClick={() => logoutAll(x)}><LogOut size={15} /></button>}</div></td></tr>)}</tbody></table></div>
    <h2 style={{ marginBottom: 8 }}>Admin logins by device</h2>
    <div className="table-wrap" style={{ marginBottom: 16 }}><table><thead><tr><th>Account</th><th>Device</th><th>IP</th><th>Logged in</th><th>Last active</th><th></th></tr></thead>
      <tbody>{sess.loading && !sess.data ? <SkeletonRows cols={6} rows={3} /> : sess.data?.length ? sess.data.map(s => <tr key={s.id}><td><b style={{ fontWeight: 500 }}>{s.admin.name}</b><div className="small muted">{s.admin.email}</div></td><td><span className="row" style={{ gap: 5 }}><Monitor size={14} />{s.device || 'Unknown device'}</span>{s.current && <span className="badge b-PRESENT">This device</span>}</td><td className="small muted">{s.ip || '–'}</td><td>{fmtDT(s.createdAt)}</td><td>{fmtDT(s.lastSeen)}</td>
        <td>{s.current ? <span className="small muted">Use Sign out</span> : <button className="btn sm danger" onClick={() => logoutSession(s)}><LogOut size={13} />Log out</button>}</td></tr>) : <tr><td colSpan={6}><Empty text="No one is logged in" /></td></tr>}</tbody></table></div>
    <h2 style={{ marginBottom: 8 }}>Admin activity (audit log)</h2>
    <div className="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead>
      <tbody>{audit.data?.length ? audit.data.map(l => <tr key={l.id}><td>{fmtDT(l.createdAt)}</td><td>{l.admin?.name || l.actor}</td><td>{l.action}</td><td className="muted small">{l.target || '–'}</td></tr>) : <tr><td colSpan={4}><Empty text="No activity" /></td></tr>}</tbody></table></div>
    {sessFor && <SessionsModal account={sessFor} me={me} onClose={() => { setSessFor(null); sess.reload(); acc.reload(); }} />}
    {a && <Modal title={a.id ? 'Edit admin' : 'Add admin'} onClose={() => setA(null)} footer={<><button className="btn" onClick={() => setA(null)}>Cancel</button><button className="btn primary" onClick={save} disabled={!a.name || !a.email || (!a.id && !a.password)}>Save</button></>}>
      <div className="form">
        <Field label="Name"><input className="input" value={a.name || ''} onChange={e => setA({ ...a, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" disabled={!!a.id} value={a.email || ''} onChange={e => setA({ ...a, email: e.target.value })} /></Field>
        <Field label="Role"><select className="input" value={a.role} onChange={e => setA({ ...a, role: e.target.value })}><option value="SUPER_ADMIN">Super admin</option><option value="ADMIN">Admin</option><option value="HR">HR</option></select></Field>
        <Field label={a.id ? 'New password (optional)' : 'Password'}><input className="input" type="password" value={a.password || ''} onChange={e => setA({ ...a, password: e.target.value })} /></Field>
        {a.id && <Field label="Status"><select className="input" value={String(a.active)} onChange={e => setA({ ...a, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Disabled</option></select></Field>}
        <Field label="Office scope (none = all)" full><div className="row" style={{ flexWrap: 'wrap' }}>{offices.data?.map(o => <label key={o.id} className="row small" style={{ gap: 4 }}><input type="checkbox" checked={a.officeIds.includes(o.id)} onChange={e => setA({ ...a, officeIds: e.target.checked ? [...a.officeIds, o.id] : a.officeIds.filter((x: string) => x !== o.id) })} />{o.name}</label>)}</div></Field>
      </div>
    </Modal>}
  </>);
}

/** Every login of one admin account (recent first), with per-device logout. */
function SessionsModal({ account, me, onClose }: { account: any; me?: string; onClose: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<any[]>(`/admin/sessions?accountId=${account.id}`);
  async function out(id: string) { try { await api(`/admin/sessions/${id}/logout`, { method: 'POST' }); toast('Device logged out'); reload(); } catch (e: any) { toast(e.message, true); } }
  async function all() { try { const r = await api(`/admin/accounts/${account.id}/logout-all`, { method: 'POST' }); toast(`${r.loggedOut} device(s) logged out`); reload(); } catch (e: any) { toast(e.message, true); } }
  return <Modal wide title={`${account.name}: logins`} onClose={onClose} footer={<><button className="btn danger" onClick={all}><LogOut size={14} />Log out all devices{account.id === me ? ' (except this one)' : ''}</button><div style={{ flex: 1 }} /><button className="btn" onClick={onClose}>Close</button></>}>
    <div className="table-wrap"><table><thead><tr><th>Device</th><th>IP</th><th>Logged in</th><th>Last active</th><th>Status</th><th></th></tr></thead>
      <tbody>{!data ? <SkeletonRows cols={6} rows={3} /> : data.length ? data.map(s => <tr key={s.id}><td>{s.device || 'Unknown device'}{s.current && <span className="badge b-PRESENT">This device</span>}</td><td className="small muted">{s.ip || '–'}</td><td>{fmtDT(s.createdAt)}</td><td>{fmtDT(s.lastSeen)}</td>
        <td>{s.active ? <Badge v="PRESENT" label="Logged in" /> : <span className="small muted">{s.revokedAt ? `Logged out ${fmtDT(s.revokedAt)}` : 'Expired'}</span>}</td>
        <td>{s.active && !s.current && <button className="btn sm danger" onClick={() => out(s.id)}><LogOut size={13} />Log out</button>}</td></tr>) : <tr><td colSpan={6}><Empty text="No logins yet" /></td></tr>}</tbody></table></div>
  </Modal>;
}
