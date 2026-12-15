'use client';
import { useState } from 'react';
import { Plus, Pencil, Trash2, LogOut, ShieldCheck, Users, History, Monitor } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: 'Super admin', ADMIN: 'Admin', HR: 'HR' };
const ago = (d: string) => { const m = Math.round((Date.now() - +new Date(d)) / 60000); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmtDT(d); };

export default function Accounts() {
  const me = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('rva_admin') || 'null') : null;
  const isSuper = me?.role === 'SUPER_ADMIN';
  const [tab, setTab] = useState(isSuper ? 'admins' : 'mine');
  const tabs = [...(isSuper ? [['admins', 'Admins', Users], ['roles', 'Roles & permissions', ShieldCheck], ['logins', 'Login history', Monitor], ['audit', 'Activity log', History]] : []), ['mine', 'My logins', Monitor]] as any[];
  return <>
    <div className="page-head"><h1>Account Management</h1></div>
    <div className="row" style={{ gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>{tabs.map(([k, l, I]) => <button key={k} className={`btn sm${tab === k ? ' primary' : ''}`} onClick={() => setTab(k)}><I size={14} />{l}</button>)}</div>
    {tab === 'admins' && <Admins me={me} />}
    {tab === 'roles' && <Roles />}
    {tab === 'logins' && <Sessions all />}
    {tab === 'audit' && <Audit />}
    {tab === 'mine' && <Sessions />}
  </>;
}

function Admins({ me }: { me: any }) {
  const toast = useToast();
  const acc = useApi<any[]>('/admin/accounts'); const offices = useApi<any[]>('/offices'); const roles = useApi<any>('/admin/roles');
  const [a, setA] = useState<any>(null);
  async function save() {
    try {
      await api(a.id ? `/admin/accounts/${a.id}` : '/admin/accounts', { method: a.id ? 'PATCH' : 'POST', json: { name: a.name, email: a.email, role: a.role, customRoleId: a.customRoleId || null, password: a.password || undefined, active: a.active, officeIds: a.officeIds } });
      toast('Admin saved'); setA(null); acc.reload();
    } catch (e: any) { toast(e.message, true); }
  }
  async function del(x: any) { if (!confirm(`Delete admin ${x.name} (${x.email})?\n\nThey are signed out at once and cannot log in again. Their activity log is kept. This cannot be undone.`)) return; try { await api(`/admin/accounts/${x.id}`, { method: 'DELETE' }); toast('Admin deleted'); acc.reload(); } catch (e: any) { toast(e.message, true); } }
  async function logoutAll(x: any) { if (!confirm(`Sign ${x.name} out of every device${x.id === me?.id ? ' except this one' : ''}?`)) return; const r = await api(`/admin/accounts/${x.id}/logout-all`, { method: 'POST' }); toast(`${r.ended} login(s) ended`); acc.reload(); }
  return <>
    <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 10 }}><button className="btn primary" onClick={() => setA({ role: 'ADMIN', active: true, officeIds: [] })}><Plus size={15} />Add admin</button></div>
    <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Office scope</th><th>Logged in now</th><th>Status</th><th></th></tr></thead>
      <tbody>{acc.loading && !acc.data ? <SkeletonRows cols={7} rows={3} /> : acc.data?.map(x => <tr key={x.id}>
        <td style={{ fontWeight: 500 }}>{x.name}{x.id === me?.id && <span className="small muted"> (you)</span>}</td><td>{x.email}</td>
        <td>{x.role === 'SUPER_ADMIN' ? 'Super admin' : x.customRole?.name || ROLE_LABEL[x.role]}</td>
        <td>{x.role === 'SUPER_ADMIN' || !x.offices.length ? 'All offices' : x.offices.map((o: any) => o.name).join(', ')}</td>
        <td>{x.sessions.length ? <span>{x.sessions.length} device{x.sessions.length > 1 ? 's' : ''}</span> : <span className="muted">–</span>}</td>
        <td><Badge v={x.active ? 'PRESENT' : 'ABSENT'} label={x.active ? 'Active' : 'Disabled'} /></td>
        <td><div className="row" style={{ gap: 2, justifyContent: 'flex-end' }}>
          <button className="icon-btn" title="Edit / rename" onClick={() => setA({ ...x, officeIds: x.offices.map((o: any) => o.id) })}><Pencil size={15} /></button>
          {x.sessions.length > 0 && <button className="icon-btn" title="Sign out everywhere" onClick={() => logoutAll(x)}><LogOut size={15} /></button>}
          {x.id !== me?.id && <button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={() => del(x)}><Trash2 size={15} /></button>}
        </div></td></tr>)}</tbody></table></div>
    {a && <Modal title={a.id ? 'Edit admin' : 'Add admin'} onClose={() => setA(null)} footer={<><button className="btn" onClick={() => setA(null)}>Cancel</button><button className="btn primary" onClick={save} disabled={!a.name || !a.email || (!a.id && !a.password)}>Save</button></>}>
      <div className="form">
        <Field label="Name"><input className="input" value={a.name || ''} onChange={e => setA({ ...a, name: e.target.value })} /></Field>
        <Field label="Email (login)"><input className="input" type="email" value={a.email || ''} onChange={e => setA({ ...a, email: e.target.value })} /></Field>
        <Field label="Access level"><select className="input" value={a.role} disabled={a.id === me?.id} onChange={e => setA({ ...a, role: e.target.value })}><option value="SUPER_ADMIN">Super admin (everything)</option><option value="ADMIN">Admin</option><option value="HR">HR</option></select></Field>
        {a.role !== 'SUPER_ADMIN' && <Field label="Custom role (permissions)"><select className="input" value={a.customRoleId || ''} onChange={e => setA({ ...a, customRoleId: e.target.value })}><option value="">None: full access except Account Management</option>{roles.data?.roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>}
        <Field label={a.id ? 'New password (optional)' : 'Password'}><input className="input" type="password" autoComplete="new-password" value={a.password || ''} onChange={e => setA({ ...a, password: e.target.value })} /></Field>
        {a.id && a.id !== me?.id && <Field label="Status"><select className="input" value={String(a.active)} onChange={e => setA({ ...a, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Disabled</option></select></Field>}
        <Field label="Office scope (none = all offices)" full><div className="row" style={{ flexWrap: 'wrap' }}>{offices.data?.map(o => <label key={o.id} className="row small" style={{ gap: 4 }}><input type="checkbox" checked={a.officeIds.includes(o.id)} onChange={e => setA({ ...a, officeIds: e.target.checked ? [...a.officeIds, o.id] : a.officeIds.filter((x: string) => x !== o.id) })} />{o.name}</label>)}</div></Field>
        {a.id && <p className="small muted full">A new password or disabling signs this admin out of every device.</p>}
      </div>
    </Modal>}
  </>;
}

function Roles() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/admin/roles');
  const [r, setR] = useState<any>(null);
  const has = (p: string) => r.permissions.includes(p);
  const setLevel = (key: string, level: '' | 'view' | 'edit') => setR({ ...r, permissions: [...r.permissions.filter((p: string) => !p.startsWith(key + ':')), ...(level === 'view' ? [`${key}:view`] : level === 'edit' ? [`${key}:view`, `${key}:edit`] : [])] });
  async function save() { try { await api(r.id ? `/admin/roles/${r.id}` : '/admin/roles', { method: r.id ? 'PATCH' : 'POST', json: r }); toast('Role saved'); setR(null); reload(); } catch (e: any) { toast(e.message, true); } }
  async function del(x: any) { if (!confirm(`Delete role "${x.name}"?\n\n${x._count.admins} admin(s) using it get full access (except Account Management) until you choose another role.`)) return; await api(`/admin/roles/${x.id}`, { method: 'DELETE' }); reload(); }
  const level = (perms: string[], key: string) => perms.includes(`${key}:edit`) ? 'Edit' : perms.includes(`${key}:view`) ? 'View' : '–';
  return <>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
      <p className="small muted" style={{ margin: 0 }}>Make roles like "Branch manager" or "Accounts" and choose what each can see or change. Account Management is always super admin only.</p>
      <button className="btn primary" onClick={() => setR({ name: '', description: '', permissions: [] })}><Plus size={15} />Create role</button></div>
    <div className="table-wrap"><table><thead><tr><th>Role</th>{data?.sections.map((s: any) => <th key={s.key} className="small">{s.label.split(/[ ,&]/)[0]}</th>)}<th>Admins</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={6} rows={2} /> : data?.roles.length ? data.roles.map((x: any) => <tr key={x.id}><td><div style={{ fontWeight: 500 }}>{x.name}</div>{x.description && <div className="small muted">{x.description}</div>}</td>
        {data.sections.map((s: any) => <td key={s.key} className="small">{level(x.permissions, s.key)}</td>)}<td>{x._count.admins}</td>
        <td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="Edit / rename" onClick={() => setR({ ...x })}><Pencil size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={() => del(x)}><Trash2 size={15} /></button></div></td></tr>)
        : <tr><td colSpan={12}><Empty text="No custom roles yet. Admin and HR have full access except Account Management." /></td></tr>}</tbody></table></div>
    {r && <Modal wide title={r.id ? `Edit role: ${r.name}` : 'Create role'} onClose={() => setR(null)} footer={<><button className="btn" onClick={() => setR(null)}>Cancel</button><button className="btn primary" disabled={!r.name?.trim()} onClick={save}>Save</button></>}>
      <div className="form">
        <Field label="Role name"><input className="input" placeholder="e.g. Branch manager" value={r.name} onChange={e => setR({ ...r, name: e.target.value })} /></Field>
        <Field label="Description (optional)"><input className="input" value={r.description || ''} onChange={e => setR({ ...r, description: e.target.value })} /></Field>
      </div>
      <div className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th>Section</th><th>No access</th><th>View only</th><th>View & change</th></tr></thead><tbody>
        {data?.sections.map((s: any) => { const cur = has(`${s.key}:edit`) ? 'edit' : has(`${s.key}:view`) ? 'view' : ''; return <tr key={s.key}><td>{s.label}</td>
          {(['', 'view', 'edit'] as const).map(l => <td key={l}><input type="radio" name={s.key} checked={cur === l} onChange={() => setLevel(s.key, l)} /></td>)}</tr>; })}
      </tbody></table></div>
      <div className="row" style={{ gap: 6, marginTop: 8 }}><button className="btn sm" onClick={() => setR({ ...r, permissions: data.sections.flatMap((s: any) => [`${s.key}:view`]) })}>All view only</button><button className="btn sm" onClick={() => setR({ ...r, permissions: data.sections.flatMap((s: any) => [`${s.key}:view`, `${s.key}:edit`]) })}>All full</button><button className="btn sm" onClick={() => setR({ ...r, permissions: [] })}>Clear</button></div>
    </Modal>}
  </>;
}

function Sessions({ all }: { all?: boolean }) {
  const toast = useToast();
  const { data, loading, reload } = useApi<any[]>(all ? '/admin/sessions' : '/auth/admin/sessions');
  const [show, setShow] = useState<'active' | 'all'>('active');
  const list = (data || []).filter(s => show === 'all' || s.active);
  async function end(s: any) { if (!confirm(`Sign out ${all ? s.admin?.name + ' on ' : ''}${s.device}?`)) return; try { await api(all ? `/admin/sessions/${s.id}/end` : `/auth/admin/sessions/${s.id}/end`, { method: 'POST' }); toast('Signed out'); reload(); } catch (e: any) { toast(e.message, true); } }
  return <>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
      <p className="small muted" style={{ margin: 0 }}>{all ? 'Every admin login: which browser and device, from which internet address, and when it was last used.' : 'Where your account is signed in. Sign out anything you do not recognise, then change your password.'}</p>
      <div className="row" style={{ gap: 4 }}><button className={`btn sm${show === 'active' ? ' primary' : ''}`} onClick={() => setShow('active')}>Signed in now</button><button className={`btn sm${show === 'all' ? ' primary' : ''}`} onClick={() => setShow('all')}>Full history</button></div></div>
    <div className="table-wrap"><table><thead><tr>{all && <th>Admin</th>}<th>Device</th><th>Internet address (IP)</th><th>Logged in</th><th>Last active</th><th>Status</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={all ? 7 : 6} rows={3} /> : list.length ? list.map(s => <tr key={s.id}>
        {all && <td style={{ fontWeight: 500 }}>{s.admin?.name}<div className="small muted">{s.admin?.email}</div></td>}
        <td>{s.device || 'Unknown'}{s.current && <span className="badge b-PRESENT" style={{ marginLeft: 6 }}>This browser</span>}</td>
        <td className="small">{s.ip ? <a href={`https://ipinfo.io/${s.ip}`} target="_blank" rel="noreferrer">{s.ip}</a> : '–'}</td>
        <td className="small">{fmtDT(s.createdAt)}</td><td className="small">{ago(s.lastSeen)}</td>
        <td>{s.active ? <Badge v="PRESENT" label="Signed in" /> : <span className="small muted">{s.endedAt ? s.endReason || 'Signed out' : 'Expired'}</span>}</td>
        <td>{s.active && !s.current && <button className="btn sm danger" onClick={() => end(s)}><LogOut size={13} />Sign out</button>}</td></tr>)
        : <tr><td colSpan={7}><Empty text={show === 'active' ? 'No one signed in' : 'No logins yet'} /></td></tr>}</tbody></table></div>
  </>;
}

function Audit() {
  const audit = useApi<any[]>('/admin/audit?take=200');
  const label = (a: string) => ({ 'admin.login': 'Logged in', 'admin.login_failed': 'Wrong password', 'admin.delete': 'Deleted an admin', 'admin.logout_all': 'Signed an admin out everywhere', 'admin.session_end': 'Ended a login', 'role.create': 'Created a role', 'role.update': 'Changed a role', 'role.delete': 'Deleted a role' } as any)[a] || a;
  return <div className="table-wrap"><table><thead><tr><th>Time</th><th>Admin</th><th>Action</th><th>Details</th></tr></thead>
    <tbody>{audit.data?.length ? audit.data.map(l => <tr key={l.id}><td className="small">{fmtDT(l.createdAt)}</td><td>{l.admin?.name || l.actor}</td>
      <td style={{ color: l.action === 'admin.login_failed' ? 'var(--danger)' : undefined }}>{label(l.action)}</td>
      <td className="muted small">{l.meta?.device ? `${l.meta.device}${l.meta.ip ? ' · ' + l.meta.ip : ''}` : l.target || '–'}</td></tr>) : <tr><td colSpan={4}><Empty text="No activity" /></td></tr>}</tbody></table></div>;
}
