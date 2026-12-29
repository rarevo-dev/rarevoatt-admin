'use client';
import { useEffect } from 'react';
import { Users, UserCheck, UserX, AlarmClock, Activity, Plane, Home } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { fmtDT, fmtTime } from '@/lib/api';
import { MonthOverview } from '@/components/month-overview';
import { Avatar, Badge, Empty, EmpLink, tone } from '@/components/ui';

const CARDS = [['total', 'Total Employees', Users], ['present', 'Present Today', UserCheck], ['absent', 'Absent Today', UserX], ['late', 'Late Arrivals', AlarmClock], ['working', 'Currently Working', Activity], ['onLeave', 'On Leave', Plane], ['wfh', 'Work From Home', Home]] as const;
const C = { present: '#16845B', late: '#E6A23C', absent: '#DC5555' };

export default function Overview() {
  const { data, loading, reload } = useApi<any>('/reports/overview');
  const { tick } = useLive();
  useEffect(() => { if (tick) reload(); }, [tick]);

  const week = (() => {
    if (!data) return [];
    const m: Record<string, any> = {};
    for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); m[d] = { day: new Date(d).toLocaleDateString('en-IN', { weekday: 'short' }), present: 0, late: 0, absent: 0 }; }
    for (const g of data.week) { const k = g.date.slice(0, 10); if (!m[k]) continue; if (['PRESENT', 'WORKING', 'HALF_DAY'].includes(g.status)) m[k].present += g._count; if (g.status === 'LATE') m[k].late += g._count; if (g.status === 'ABSENT') m[k].absent += g._count; }
    return Object.values(m);
  })();
  const monthly = data ? Object.entries(data.monthly).sort().map(([k, v]: any) => ({ month: new Date(k + '-01').toLocaleDateString('en-IN', { month: 'short' }), ...v })) : [];
  const ins = data?.recentEvents.filter((e: any) => e.type === 'CHECK_IN').slice(0, 6) || [];
  const outs = data?.recentEvents.filter((e: any) => e.type === 'CHECK_OUT').slice(0, 6) || [];
  const rate = data?.cards.total ? Math.round((data.cards.present / data.cards.total) * 100) : 0;

  return (<>
    <div className="page-head"><div><h1>Overview</h1><div className="muted small">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div></div></div>
    <div className="grid stats" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', marginBottom: 12 }}>
      {CARDS.map(([k, l, I]) => <div key={k} className="card stat tint" style={tone(l)}><div className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">{l}</span><span className="i"><I size={15} /></span></div><div className="v">{loading && !data ? <div className="sk" style={{ width: 40, height: 22 }} /> : data?.cards[k]}</div></div>)}
    </div>
    <div className="grid g3" style={{ marginBottom: 12 }}>
      <div className="card"><div className="card-head"><h2>Today</h2></div>
        <div style={{ fontSize: 28, fontWeight: 600, color: 'var(--primary)' }}>{rate}%</div><div className="muted small" style={{ marginBottom: 10 }}>attendance rate</div>
        <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${rate}%`, height: '100%', background: 'var(--primary)', transition: 'width .4s' }} /></div>
        <div className="grid g2" style={{ marginTop: 12, gap: 6 }}>{[['Present', data?.cards.present], ['Late', data?.cards.late], ['Absent', data?.cards.absent], ['Leave', data?.cards.onLeave], ['Work from home', data?.cards.wfh]].map(([l, v]) => <div key={l as string} className="small"><span className="muted">{l}: </span><b>{v ?? '–'}</b></div>)}</div>
      </div>
      <div className="card" style={{ gridColumn: 'span 2' }}><div className="card-head"><h2>Weekly attendance</h2></div>
        <ResponsiveContainer width="100%" height={180}><BarChart data={week} barGap={2}><CartesianGrid stroke="#EEF2EF" vertical={false} /><XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} width={28} /><Tooltip /><Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="present" name="Present" fill={C.present} radius={[3, 3, 0, 0]} /><Bar dataKey="late" name="Late" fill={C.late} radius={[3, 3, 0, 0]} /><Bar dataKey="absent" name="Absent" fill={C.absent} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
      </div>
    </div>
    <div className="grid g3" style={{ marginBottom: 12 }}>
      <div className="card" style={{ gridColumn: 'span 2' }}><div className="card-head"><h2>Monthly attendance</h2></div>
        <ResponsiveContainer width="100%" height={200}><BarChart data={monthly}><CartesianGrid stroke="#EEF2EF" vertical={false} /><XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} width={32} /><Tooltip /><Legend iconSize={8} wrapperStyle={{ fontSize: 12 }} /><Bar dataKey="present" name="Present" fill={C.present} radius={[3, 3, 0, 0]} /><Bar dataKey="late" name="Late" fill={C.late} radius={[3, 3, 0, 0]} /><Bar dataKey="absent" name="Absent" fill={C.absent} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer>
      </div>
      <div className="card"><div className="card-head"><h2>Attendance exceptions</h2></div>
        {data?.exceptions.length ? data.exceptions.map((e: any) => <div key={e.id} className="list-item"><div style={{ flex: 1 }}><div style={{ fontWeight: 500 }}><EmpLink id={e.employeeId ?? e.employee?.id} name={e.employee.name} /></div><div className="small muted">{fmtDT(e.at)}{e.distanceM ? ` · ${Math.round(e.distanceM)} m away` : ''}</div></div><Badge v={e.verify} /></div>) : <Empty text="No exceptions this week" />}
      </div>
    </div>
    <MonthOverview />
    <div className="grid g3">
      {[['Recent check-ins', ins], ['Recent check-outs', outs], ['Latest activity', data?.recentEvents.slice(0, 6) || []]].map(([t, list]: any) => (
        <div key={t} className="card"><div className="card-head"><h2>{t}</h2></div>
          {list.length ? list.map((e: any) => <div key={e.id} className="list-item"><Avatar name={e.employee.name} src={e.employee.photoUrl} /><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 500 }}><EmpLink id={e.employeeId ?? e.employee?.id} name={e.employee.name} /></div><div className="small muted">{e.employee.employeeCode} · {e.type.replace('_', ' ').toLowerCase()}</div></div><span className="small">{fmtTime(e.at)}</span></div>) : <Empty text="Nothing yet today" />}
        </div>))}
    </div>
  </>);
}
