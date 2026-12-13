'use client';
import { useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';

export default function Accounts() {
  const toast = useToast();
  const acc = useApi<any[]>('/admin/accounts'); const offices = useApi<any[]>('/offices'); const audit = useApi<any[]>('/admin/audit?take=100');
  const [a, setA] = useState<any>(null);
  async function save() {
    try { await api(a.id ? `/admin/accounts/${a.id}` : '/admin/accounts', { method: a.id ? 'PATCH' : 'POST', json: { name: a.name, email: a.email, role: a.role, password: a.password || undefined, active: a.active, officeIds: a.officeIds } }); toast('Account saved'); setA(null); acc.reload(); } catch (e: any) { toast(e.message, true); }
  }
  if (acc.error) return <><h1>Account Management</h1><div className="card" style={{ marginTop: 12 }}><Empty text="Only super admins can manage admin accounts." /></div></>;
  return (<>
    <div className="page-head"><h1>Account Management</h1><button className="btn primary" onClick={() => setA({ role: 'ADMIN', active: true, officeIds: [] })}><Plus size={15} />Add admin</button></div>
    <div className="table-wrap" style={{ marginBottom: 16 }}><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Office scope</th><th>Status</th><th></th></tr></thead>
      <tbody>{acc.loading && !acc.data ? <SkeletonRows cols={6} rows={3} /> : acc.data?.map(x => <tr key={x.id}><td style={{ fontWeight: 500 }}>{x.name}</td><td>{x.email}</td><td>{x.role.replace('_', ' ')}</td><td>{x.role === 'SUPER_ADMIN' || !x.offices.length ? 'All offices' : x.offices.map((o: any) => o.name).join(', ')}</td><td><Badge v={x.active ? 'PRESENT' : 'ABSENT'} label={x.active ? 'Active' : 'Disabled'} /></td><td><button className="icon-btn" onClick={() => setA({ ...x, officeIds: x.offices.map((o: any) => o.id) })}><Pencil size={15} /></button></td></tr>)}</tbody></table></div>
    <h2 style={{ marginBottom: 8 }}>Admin activity (audit log)</h2>
    <div className="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead>
      <tbody>{audit.data?.length ? audit.data.map(l => <tr key={l.id}><td>{fmtDT(l.createdAt)}</td><td>{l.admin?.name || l.actor}</td><td>{l.action}</td><td className="muted small">{l.target || '–'}</td></tr>) : <tr><td colSpan={4}><Empty text="No activity" /></td></tr>}</tbody></table></div>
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
