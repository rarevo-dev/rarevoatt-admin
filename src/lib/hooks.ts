'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
export function useApi<T = any>(path: string | null, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const last = useRef(0); // only the newest request counts: a slow answer for an earlier filter is dropped
  const load = useCallback(async () => {
    if (!path) return; const n = ++last.current; setLoading(true);
    try { const d = await api<T>(path); if (n === last.current) { setData(d); setError(null); } } catch (e: any) { if (n === last.current) setError(e.message); } finally { if (n === last.current) setLoading(false); }
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load, setData };
}
