'use client';
import { useEffect, useState } from 'react';
import { Copy, KeyRound, LogOut, Monitor, ShieldCheck } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Modal, useToast } from '@/components/ui';

/** Is the signed-in admin a super admin (only they can give admin access)? */
export const isSuper = () => typeof window !== 'undefined' && JSON.parse(localStorage.getItem('rva_admin') || '{}')?.role === 'SUPER_ADMIN';

/**
 * Admin-site access for one employee: give them one of your roles (they log in to this admin site with their
 * email), change it, reset the password, see the devices they are logged in on, or remove access.
 */
export function AdminAccess({ employee, compact, onChanged }: { employee: { id: string; name: string; email?: string | null }; compact?: boolean; onChanged?: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<any>(isSuper() ? `/employees/${employee.id}/admin-access` : null);
  const [access, setAccess] = useState('NONE');
  const [busy, setBusy] = useState(false); const [creds, setCreds] = useState<any>(null);
  const a = data?.admin;
  const current = a && a.active ? a.customRoleId || a.role : 'NONE';
  useEffect(() => { if (data) setAccess(current); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!isSuper()) return null;

  async function save(resetPassword = false) {
    setBusy(true);
    try {
      const r = await api(`/employees/${employee.id}/admin-access`, { method: 'PUT', json: { access, resetPassword } });
      toast(access === 'NONE' ? 'Admin access removed' : `Admin access: ${r.role}`);
      if (r.temporaryPassword) setCreds(r);
      reload(); onChanged?.();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  async function logout(id: string) { try { await api(`/admin/sessions/${id}/end`, { method: 'POST' }); toast('Logged out of that device'); reload(); } catch (e: any) { toast(e.message, true); } }

  return <div className={compact ? '' : 'card'}>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}><h3 className="row" style={{ gap: 6 }}><ShieldCheck size={16} />Admin site access</h3>{a?.active && <Badge v="PRESENT" label={a.customRole?.name || a.role.replace('_', ' ')} />}</div>
    {!data ? <div className="sk" /> : <>
      <p className="small muted" style={{ marginBottom: 8 }}>Give {employee.name} one of your roles (Account Management → Roles & permissions). They log in to this admin site with <b>{a?.email || employee.email || 'their email'}</b> and see only what the role allows.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <select className="input" style={{ maxWidth: 280 }} value={access} onChange={e => setAccess(e.target.value)}>
          <option value="NONE">No admin access</option>
          {data.roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
          <option value="ADMIN">Admin (everything except Account Management)</option>
          <option value="HR">HR (everything except Account Management)</option>
        </select>
        <button className="btn primary" disabled={busy || access === current} onClick={() => save()}>{access === 'NONE' ? 'Remove access' : current === 'NONE' ? 'Give access' : 'Change role'}</button>
        {a?.active && <button className="btn" disabled={busy} title="New temporary password; logs them out everywhere" onClick={() => { if (confirm(`Reset ${employee.name}'s admin password? They are logged out of every device.`)) save(true); }}><KeyRound size={14} />Reset password</button>}
      </div>
      {!employee.email && !a && <p className="small" style={{ color: 'var(--danger)', marginTop: 6 }}>Add an email to this employee first; it is their admin login.</p>}
      {a?.active && <div style={{ marginTop: 12 }}>
        <div className="small muted" style={{ marginBottom: 6 }}>Login: <b>{a.email}</b> · access since {fmtDT(a.createdAt)}{data.lastLogin ? ` · last login ${fmtDT(data.lastLogin.createdAt)} (${data.lastLogin.device || 'unknown device'})` : ' · never logged in'}</div>
        {a.sessions.length ? <div className="table-wrap"><table><thead><tr><th>Logged in on</th><th>IP</th><th>Since</th><th>Last active</th><th></th></tr></thead>
          <tbody>{a.sessions.map((s: any) => <tr key={s.id}><td><span className="row" style={{ gap: 5 }}><Monitor size={14} />{s.device || 'Unknown device'}</span></td><td className="small muted">{s.ip || '–'}</td><td>{fmtDT(s.createdAt)}</td><td>{fmtDT(s.lastSeen)}</td>
            <td><button className="btn sm danger" onClick={() => logout(s.id)}><LogOut size={13} />Log out</button></td></tr>)}</tbody></table></div>
          : <p className="small muted">Not logged in on any device now.</p>}
      </div>}
    </>}
    {creds && <Modal title="Admin login" onClose={() => setCreds(null)} footer={<button className="btn primary" onClick={() => setCreds(null)}>Done</button>}>
      <p style={{ marginBottom: 10 }}>Share these with <b>{employee.name}</b> securely. The password is shown only once.</p>
      <div className="cred">Admin site: {typeof location !== 'undefined' ? location.origin : ''}/login<br />Email: {creds.email}<br />Temporary password: {creds.temporaryPassword}<br />Role: {creds.role}</div>
      <button className="btn" style={{ marginTop: 10 }} onClick={() => { navigator.clipboard.writeText(`RarevoAtt admin login\nSite: ${location.origin}/login\nEmail: ${creds.email}\nPassword: ${creds.temporaryPassword}\nRole: ${creds.role}`); toast('Copied'); }}><Copy size={14} />Copy message</button>
    </Modal>}
  </div>;
}
