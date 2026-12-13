'use client';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { getToken } from './api';

type Listener = (ev: string, payload: any) => void;
const Ctx = createContext<{ subscribe: (l: Listener) => () => void; tick: number }>({ subscribe: () => () => {}, tick: 0 });
export const useLive = () => useContext(Ctx);

/** One socket for the dashboard; pages subscribe to refresh on attendance events. */
export function LiveProvider({ children, onNotification }: { children: ReactNode; onNotification: (n: any) => void }) {
  const listeners = useRef(new Set<Listener>());
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const s: Socket = io({ path: '/ws', auth: { token: getToken() }, transports: ['websocket'] });
    s.on('attendance', p => { listeners.current.forEach(l => l('attendance', p)); setTick(t => t + 1); });
    s.on('notification', n => { onNotification(n); listeners.current.forEach(l => l('notification', n)); });
    return () => { s.disconnect(); };
  }, []);
  return <Ctx.Provider value={{ tick, subscribe: l => { listeners.current.add(l); return () => listeners.current.delete(l); } }}>{children}</Ctx.Provider>;
}
