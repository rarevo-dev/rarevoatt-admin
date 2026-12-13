'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '@/lib/api';

export default function Login() {
  const r = useRouter();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const res = await api('/auth/admin/login', { method: 'POST', json: { email, password } }); setToken(res.token); localStorage.setItem('rva_admin', JSON.stringify(res.admin)); r.replace('/overview'); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <form onSubmit={submit} className="card" style={{ width: '100%', maxWidth: 380, padding: 24, display: 'grid', gap: 14 }}>
        <div style={{ textAlign: 'center' }}><img src="/logo.png" alt="Rarevo" style={{ width: 120, height: 120 }} /><h1>RarevoAtt</h1><div className="muted small">Admin sign in</div></div>
        <div className="field"><label>Email</label><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></div>
        <div className="field"><label>Password</label><input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required /></div>
        {err && <div className="small" style={{ color: 'var(--danger)' }}>{err}</div>}
        <button className="btn primary" style={{ justifyContent: 'center' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <a href="/download" className="small muted" style={{ textAlign: 'center' }}>Download the employee app</a>
      </form>
    </div>
  );
}
