'use client';
export const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem('rva_token') : null);
export const setToken = (t: string | null) => (t ? localStorage.setItem('rva_token', t) : localStorage.removeItem('rva_token'));

export async function api<T = any>(path: string, opts: RequestInit & { json?: any } = {}): Promise<T> {
  const headers: any = { ...(opts.headers || {}) };
  const t = getToken(); if (t) headers.Authorization = `Bearer ${t}`;
  let body = opts.body;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  const res = await fetch(`/api${path}`, { ...opts, headers, body });
  if (res.status === 401 && !path.startsWith('/auth/')) { setToken(null); location.href = '/login'; throw new Error('Session expired'); }
  if (!res.ok) { let m = res.statusText; try { const j = await res.json(); m = Array.isArray(j.message) ? j.message.join(', ') : j.message || m; } catch {} throw new Error(m); }
  const ct = res.headers.get('content-type') || '';
  return (ct.includes('json') ? res.json() : (res as any)) as T;
}

export async function download(path: string, filename: string) {
  const res = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('Export failed');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

export const photoUrl = (id: string) => `/api/attendance/photo/${id}?token=${getToken()}`;
const TZ = 'Asia/Kolkata';
export const fmtTime = (d?: string | null) => (d ? new Date(d).toLocaleTimeString('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '–');
export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }) : '–');
export const fmtDT = (d?: string | null) => (d ? new Date(d).toLocaleString('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');
/** "445 min (7h 25m)"; under an hour just "45 min". */
export const minH = (m?: number | null) => (!m ? '–' : m < 60 ? `${m} min` : `${m} min (${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''})`);
export const fmtMin = (m?: number) => (m ? `${Math.floor(m / 60)}h ${m % 60}m` : '–');
export const liveMin = (r: any) => (r?.checkIn ? (r.checkOut ? r.workMinutes : Math.round((Date.now() - +new Date(r.checkIn)) / 60000)) : 0);
export const initials = (n = '') => n.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
