'use client';
import { useEffect, useState } from 'react';
import { api, fmtMin, fmtTime, liveMin } from '@/lib/api';
import { useLive } from '@/lib/live';
import { Avatar, Badge, Empty, SkeletonRows } from '@/components/ui';

export default function Live() {
  const [rows, setRows] = useState<any[] | null>(null); const [filter, setFilter] = useState('all');
  const [, force] = useState(0);
  const { subscribe } = useLive();
  const load = () => api('/attendance/live').then(setRows);
  useEffect(() => { load(); const off = subscribe(ev => ev === 'attendance' && load()); const t = setInterval(() => force(x => x + 1), 30000); return () => { off(); clearInterval(t); }; }, []);
  const status = (r: any) => (!r ? 'ABSENT' : r.checkIn && !r.checkOut ? 'WORKING' : r.status);
  const shown = rows?.filter(e => filter === 'all' || (filter === 'in' ? e.record?.checkIn && !e.record?.checkOut : filter === 'out' ? e.record?.checkOut : !e.record?.checkIn));
  const n = (f: (e: any) => any) => rows?.filter(f).length ?? 0;
  return (<>
    <div className="page-head"><div><h1>Live Attendance</h1><div className="muted small"><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 4, background: 'var(--primary)', marginRight: 6 }} />Updates automatically</div></div>
      <div className="tabs">{[['all', `All (${rows?.length ?? 0})`], ['in', `Working (${n(e => e.record?.checkIn && !e.record?.checkOut)})`], ['out', `Checked out (${n(e => e.record?.checkOut)})`], ['none', `Not in (${n(e => !e.record?.checkIn)})`]].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div></div>
    <div className="table-wrap"><table><thead><tr><th>Employee</th><th>ID</th><th>Office</th><th>Check-in</th><th>Check-out</th><th>Working</th><th>Status</th></tr></thead>
      <tbody>{!rows ? <SkeletonRows cols={7} /> : shown!.length ? shown!.map(e => <tr key={e.id}><td><div className="row"><Avatar name={e.name} src={e.photoUrl} /><span style={{ fontWeight: 500 }}>{e.name}</span></div></td><td>{e.employeeCode}</td><td>{e.office || '–'}</td><td>{fmtTime(e.record?.checkIn)}</td><td>{fmtTime(e.record?.checkOut)}</td><td>{fmtMin(liveMin(e.record))}</td><td><Badge v={status(e.record)} label={!e.record?.checkIn && !e.record ? 'Not checked in' : undefined} /></td></tr>) : <tr><td colSpan={7}><Empty text="No employees here" /></td></tr>}</tbody></table></div>
  </>);
}
