'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Users, Radio, MonitorSmartphone, ClipboardList, CalendarDays, Plane, Clock, Building2, BarChart3, ShieldCheck, Bell, Settings, Briefcase, Menu, LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { api, fmtDT, getToken, setToken } from '@/lib/api';
import { LiveProvider } from '@/lib/live';
import { ToastProvider, useToast } from '@/components/ui';

/** Menu item → permission section (undefined = every admin; Account Management shows "My logins" to everyone). */
const SECTION_OF: Record<string, string> = { '/employees': 'employees', '/live': 'attendance', '/records': 'attendance', '/calendar': 'attendance', '/leave': 'leave', '/visits': 'visits', '/shifts': 'shifts', '/offices': 'offices', '/reports': 'reports', '/devices': 'devices', '/settings': 'settings' };
const NAV = [
  ['/overview', 'Overview', LayoutDashboard], ['/employees', 'Employees', Users], ['/live', 'Live Attendance', Radio],
  ['/records', 'Attendance Records', ClipboardList], ['/calendar', 'Attendance Calendar', CalendarDays], ['/leave', 'Leave Management', Plane], ['/visits', 'Client Visits', Briefcase],
  ['/shifts', 'Shifts & Working Hours', Clock], ['/offices', 'Office Locations', Building2], ['/reports', 'Reports & Analytics', BarChart3],
  ['/devices', 'Devices & Logins', MonitorSmartphone], ['/accounts', 'Account Management', ShieldCheck], ['/notifications', 'Notifications', Bell], ['/settings', 'Settings', Settings],
] as const;

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter(); const toast = useToast();
  const [collapsed, setCollapsed] = useState(false); const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState<any>(null); const [unread, setUnread] = useState(0);
  const [bell, setBell] = useState(false); const [items, setItems] = useState<any[]>([]);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!getToken()) return void router.replace('/login');
    setAdmin(JSON.parse(localStorage.getItem('rva_admin') || 'null')); refreshCount();
    api('/auth/me').then(m => { setAdmin(m); localStorage.setItem('rva_admin', JSON.stringify(m)); }).catch(() => {});
  }, []);
  const can = (href: string) => {
    if (!admin) return true;
    if (admin.role === 'SUPER_ADMIN' || admin.perms == null) return true;
    const sec = SECTION_OF[href]; if (sec === undefined) return true;
    return admin.perms.includes(`${sec}:view`) || admin.perms.includes(`${sec}:edit`);
  };
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { const h = () => refreshCount(); window.addEventListener('rva-devices', h); return () => window.removeEventListener('rva-devices', h); }, []);
  useEffect(() => { const h = (e: MouseEvent) => { if (ddRef.current && !ddRef.current.contains(e.target as Node)) setBell(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const [devReq, setDevReq] = useState(0); const [counts, setCounts] = useState<Record<string, number>>({});
  const refreshCount = () => { api('/notifications/unread-count').then(r => setUnread(r.count)).catch(() => {}); api('/device-requests?status=PENDING').then(r => setDevReq(r.length)).catch(() => {}); api('/visits?status=PENDING').then(r => setCounts(c => ({ ...c, '/visits': r.length }))).catch(() => {}); api('/leave/requests?status=PENDING').then(r => setCounts(c => ({ ...c, '/leave': r.length }))).catch(() => {}); };
  async function openBell() { setBell(b => !b); setItems(await api('/notifications')); }

  return (
    <LiveProvider onNotification={n => { toast(n.title); setUnread(u => u + 1); if (/^(device|visit|leave)/.test(String(n.type))) refreshCount(); }}>
      <div className="shell">
        <aside className={`sidebar${collapsed ? ' collapsed' : ''}${open ? ' open' : ''}`}>
          <div className="brand"><img src="/icon.png" alt="" className="logo" /><span className="lbl">RarevoAtt</span></div>
          <nav className="nav">
            {NAV.filter(([href]) => can(href as string)).map(([href, label, Icon]) => <Link key={href} href={href} className={path.startsWith(href) ? 'active' : ''} title={label}><Icon size={17} /><span className="lbl">{label}</span>{href === '/devices' && devReq > 0 && <span className="nav-count">{devReq}</span>}{counts[href] > 0 && <span className="nav-count">{counts[href]}</span>}</Link>)}
          </nav>
          <div className="nav" style={{ flex: 'none', borderTop: '1px solid var(--border)' }}>
            <a href="#" onClick={async () => { await api('/auth/logout', { method: 'POST', json: {} }).catch(() => {}); setToken(null); router.replace('/login'); }}><LogOut size={17} /><span className="lbl">Sign out</span></a>
          </div>
        </aside>
        <div className={`backdrop${open ? ' show' : ''}`} onClick={() => setOpen(false)} />
        <div className={`main${collapsed ? ' wide' : ''}`}>
          <header className="topbar">
            <button className="icon-btn mobile-only" onClick={() => (window.innerWidth <= 1024 ? setOpen(true) : setCollapsed(c => !c))} aria-label="Toggle menu">
              {typeof window !== 'undefined' && window.innerWidth <= 1024 ? <Menu size={18} /> : collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <div style={{ flex: 1 }} />
            <div className="dd" ref={ddRef}>
              <button className="icon-btn" onClick={openBell} aria-label="Notifications" style={{ position: 'relative' }}>
                <Bell size={18} />{unread > 0 && <span style={{ position: 'absolute', top: 4, right: 4, background: 'var(--danger)', color: '#fff', fontSize: 10, borderRadius: 3, padding: '0 4px' }}>{unread > 99 ? '99+' : unread}</span>}
              </button>
              {bell && <div className="dd-menu">
                <div className="card-head" style={{ padding: '10px 12px', margin: 0, borderBottom: '1px solid var(--border)' }}><h3>Notifications</h3><button className="btn sm" onClick={async () => { await api('/notifications/read-all', { method: 'POST' }); setUnread(0); setItems(i => i.map(x => ({ ...x, read: true }))); }}>Mark all read</button></div>
                {items.length === 0 ? <div className="empty-state small">No notifications</div> : items.slice(0, 20).map(n => <div key={n.id} style={{ padding: '9px 12px', borderBottom: '1px solid var(--border)', background: n.read ? '#fff' : '#F6FBF8' }}><div style={{ fontWeight: 500 }}>{n.title}</div><div className="small muted">{n.body}</div><div className="small muted">{fmtDT(n.createdAt)}</div></div>)}
                <Link href="/notifications" className="small" style={{ display: 'block', padding: 10, textAlign: 'center', color: 'var(--primary)' }} onClick={() => setBell(false)}>View all</Link>
              </div>}
            </div>
            <div className="row" style={{ marginLeft: 6 }}><div className="avatar">{(admin?.name || 'A')[0]}</div><div className="lbl" style={{ lineHeight: 1.2 }}><div style={{ fontWeight: 500 }}>{admin?.name}</div><div className="small muted">{admin?.roleName || admin?.role?.replace('_', ' ')}</div></div></div>
          </header>
          <main className="content">{children}</main>
        </div>
      </div>
    </LiveProvider>
  );
}

export default function DashLayout({ children }: { children: React.ReactNode }) { return <ToastProvider><Shell>{children}</Shell></ToastProvider>; }
