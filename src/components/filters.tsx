'use client';
import { useApi } from '@/lib/hooks';
import { PeriodPicker, thisMonth } from '@/components/period';
export type RecFilter = { range: string; from: string; to: string; departmentId: string; employeeId: string; status: string; officeId: string; period?: string };
export const emptyFilter: RecFilter = { range: 'today', from: '', to: '', departmentId: '', employeeId: '', status: '', officeId: '' };
export const toQs = (f: RecFilter) => new URLSearchParams(Object.entries(f).filter(([, v]) => v) as any).toString();
export function RecordFilters({ f, set }: { f: RecFilter; set: (f: RecFilter) => void }) {
  const deps = useApi<any[]>('/departments'); const emps = useApi<any[]>('/employees'); const offices = useApi<any[]>('/offices');
  return <div className="filters">
    <select className="input" value={f.range} onChange={e => set({ ...f, range: e.target.value, period: e.target.value === 'period' ? thisMonth() : '' })}><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">This week</option><option value="month">This month</option><option value="period">Choose month / year</option><option value="custom">Custom range</option></select>
    {f.range === 'period' && <PeriodPicker value={f.period || thisMonth()} onChange={p => set({ ...f, period: p })} />}
    {f.range === 'custom' && <><input className="input" type="date" value={f.from} onChange={e => set({ ...f, from: e.target.value })} /><input className="input" type="date" value={f.to} onChange={e => set({ ...f, to: e.target.value })} /></>}
    <select className="input" value={f.departmentId} onChange={e => set({ ...f, departmentId: e.target.value })}><option value="">All departments</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
    <select className="input" value={f.employeeId} onChange={e => set({ ...f, employeeId: e.target.value })}><option value="">All employees</option>{emps.data?.map(d => <option key={d.id} value={d.id}>{d.name} ({d.employeeCode})</option>)}</select>
    <select className="input" value={f.status} onChange={e => set({ ...f, status: e.target.value })}><option value="">All statuses</option>{['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE', 'HOLIDAY', 'WORKING'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
    <select className="input" value={f.officeId} onChange={e => set({ ...f, officeId: e.target.value })}><option value="">All offices</option>{offices.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
  </div>;
}
