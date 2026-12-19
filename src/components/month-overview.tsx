'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { MonthReport } from '@/components/month-report';
import { periodName, thisMonth } from '@/components/period';

/** Overview: any month of everyone, with late and loss-of-pay hours and the total. */
export function MonthOverview() {
  const [ym, setYm] = useState(thisMonth()); const [q, setQ] = useState('');
  const move = (n: number) => { const [y, m] = ym.split('-').map(Number); setYm(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)); };
  return <div style={{ marginBottom: 12 }}>
    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
      <div className="row"><button className="icon-btn" title="Previous month" onClick={() => move(-1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 130, textAlign: 'center' }}>{periodName(ym)}</b><button className="icon-btn" title="Next month" disabled={ym >= thisMonth()} onClick={() => move(1)}><ChevronRight size={16} /></button></div>
      <div style={{ position: 'relative' }}><Search size={14} style={{ position: 'absolute', left: 9, top: 11, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 28, width: 200 }} placeholder="Search name or ID" value={q} onChange={e => setQ(e.target.value)} /></div>
    </div>
    <MonthReport ym={ym} search={q} departmentId="" />
  </div>;
}
