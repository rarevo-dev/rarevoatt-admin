'use client';
import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { download, fmtMin } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useToast, Empty, tone } from '@/components/ui';
import { RecordsReport } from '@/components/records-report';
import { RecordFilters, emptyFilter, toQs } from '@/components/filters';

const COL: Record<string, string> = { PRESENT: '#16845B', WORKING: '#4FB088', LATE: '#E6A23C', HALF_DAY: '#F0C27A', ABSENT: '#DC5555', LEAVE: '#3B5FA8', HOLIDAY: '#6A4BAA' };

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState<'charts' | 'records'>('charts');
  const [f, setF] = useState({ ...emptyFilter, range: 'month' }); const qs = toQs(f);
  const ready = f.range !== 'custom' || (f.from && f.to);
  const { data } = useApi<any[]>(ready && tab === 'charts' ? `/attendance/records?${qs}` : null, [qs]);
  const byStatus = Object.entries((data || []).reduce((a: any, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {})).map(([name, value]) => ({ name, value }));
  const byEmp = Object.values((data || []).reduce((a: any, r) => { const k = r.employee.employeeCode; a[k] ??= { name: r.employee.name, minutes: 0, days: 0, late: 0 }; a[k].minutes += r.workMinutes; if (r.checkIn) a[k].days++; if (r.lateMinutes) a[k].late++; return a; }, {})) as any[];
  byEmp.sort((a, b) => b.minutes - a.minutes);
  const late = new Set((data || []).filter(r => r.lateMinutes).map(r => r.employeeId ?? r.employee.employeeCode)).size;
  const one = byEmp.length === 1 ? byEmp[0] : null;
  const tot = byEmp.reduce((s, e) => s + e.minutes, 0);
  async function exp(fmt: string, q = qs) { try { await download(`/reports/export?${q}&format=${fmt}`, `attendance-report.${fmt}`); } catch (e: any) { toast(e.message, true); } }
  return (<>
    <div className="page-head"><h1>Reports & Analytics</h1><div className="row"><div className="tabs"><button className={tab === 'charts' ? 'on' : ''} onClick={() => setTab('charts')}>Analytics</button><button className={tab === 'records' ? 'on' : ''} onClick={() => setTab('records')}>Records</button></div>{tab === 'charts' && <><button className="btn" onClick={() => exp('xlsx')}><FileSpreadsheet size={15} />Export Excel</button><button className="btn" onClick={() => exp('pdf')}><FileText size={15} />Export PDF</button></>}</div></div>
    {tab === 'records' ? <RecordsReport onExport={exp} /> : <>
    <RecordFilters f={f} set={setF} />
    <div className="grid stats" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', marginBottom: 12 }}>
      {[['Employees', byEmp.length, one ? one.name : 'with records in this filter'], ['Records', data?.length ?? 0, ''], ['Total hours worked', fmtMin(tot), ''], ['Avg hours / day', fmtMin(Math.round(tot / Math.max(1, byEmp.reduce((s, e) => s + e.days, 0)))), ''], ['Late arrivals', byEmp.reduce((s, e) => s + e.late, 0), one ? '' : `${late} employee${late === 1 ? '' : 's'}`]].map(([l, v, sub]) => <div key={l as string} className="card stat tint" style={tone(l)}><span className="muted small">{l}</span><div className="v">{v}</div>{sub && <span className="muted small">{sub}</span>}</div>)}
    </div>
    <div className="grid g3">
      <div className="card"><div className="card-head"><h2>Status breakdown</h2></div>{byStatus.length ? <ResponsiveContainer width="100%" height={220}><PieChart><Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>{byStatus.map(s => <Cell key={s.name} fill={COL[s.name]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <Empty text="No data" />}
        <div className="legend">{byStatus.map(s => <span key={s.name} className="small row" style={{ gap: 4 }}><span style={{ width: 8, height: 8, background: COL[s.name], borderRadius: 2 }} />{s.name.replace('_', ' ')} {s.value as any}</span>)}</div></div>
      <div className="card" style={{ gridColumn: 'span 2' }}><div className="card-head"><h2>Hours worked by employee</h2></div>{byEmp.length ? <ResponsiveContainer width="100%" height={Math.max(260, Math.min(15, byEmp.length) * 32 + 40)}><BarChart data={byEmp.slice(0, 15).map(e => ({ ...e, hours: +(e.minutes / 60).toFixed(1) }))} layout="vertical" margin={{ left: 20 }}><CartesianGrid stroke="#EEF2EF" horizontal={false} /><XAxis type="number" fontSize={12} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={140} interval={0} fontSize={12} tickLine={false} axisLine={false} /><Tooltip /><Bar dataKey="hours" fill="#16845B" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer> : <Empty text="No data" />}</div>
    </div></>}
  </>);
}
