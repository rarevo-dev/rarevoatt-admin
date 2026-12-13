'use client';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Empty, SkeletonRows } from '@/components/ui';
export default function Notifications() {
  const { data, loading, reload } = useApi<any[]>('/notifications');
  return (<>
    <div className="page-head"><h1>Notifications</h1><button className="btn" onClick={async () => { await api('/notifications/read-all', { method: 'POST' }); reload(); }}>Mark all read</button></div>
    <div className="table-wrap"><table><thead><tr><th>Time</th><th>Notification</th><th>Details</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={4} /> : data?.length ? data.map(n => <tr key={n.id} style={{ background: n.read ? undefined : '#F6FBF8' }}><td>{fmtDT(n.createdAt)}</td><td style={{ fontWeight: n.read ? 400 : 600 }}>{n.title}</td><td style={{ whiteSpace: 'normal' }} className="muted">{n.body}</td><td>{!n.read && <button className="btn sm" onClick={async () => { await api(`/notifications/${n.id}/read`, { method: 'POST' }); reload(); }}>Mark read</button>}</td></tr>) : <tr><td colSpan={4}><Empty text="No notifications" /></td></tr>}</tbody></table></div>
  </>);
}
