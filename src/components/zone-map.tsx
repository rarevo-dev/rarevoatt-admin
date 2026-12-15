'use client';
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';

/** Office area being edited. Square = metres from the centre to each side, turned by rotationDeg. */
export interface ZoneValue {
  latitude?: number | string; longitude?: number | string;
  shape?: 'CIRCLE' | 'SQUARE'; radiusM?: number | string;
  northM?: number; southM?: number; eastM?: number; westM?: number; rotationDeg?: number;
}

const M = 111320;
/** Corner points of the square (lat/lng) from the centre and side distances. */
export function squareCorners(v: Required<Pick<ZoneValue, 'northM' | 'southM' | 'eastM' | 'westM'>> & { latitude: number; longitude: number; rotationDeg?: number }) {
  const r = ((v.rotationDeg || 0) * Math.PI) / 180, cos = Math.cos((v.latitude * Math.PI) / 180);
  const pt = (x: number, y: number): [number, number] => {
    const X = x * Math.cos(r) - y * Math.sin(r), Y = x * Math.sin(r) + y * Math.cos(r); // inverse of the server check (common/zone.ts)
    return [v.latitude + Y / M, v.longitude + X / (M * cos)];
  };
  return [pt(-v.westM, v.northM), pt(v.eastM, v.northM), pt(v.eastM, -v.southM), pt(-v.westM, -v.southM)];
}

/**
 * Map of the office: satellite or street view. Click the map or drag the pin to move the centre.
 * Circle: radius. Square: drawn on the building; each side grows or shrinks by 1 m, all sides together, or turns.
 */
export function ZoneMap({ value, onChange }: { value: ZoneValue; onChange: (v: ZoneValue) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layers = useRef<{ shape?: Leaflet.Layer; pin?: Leaflet.Marker; tiles?: Leaflet.TileLayer }>({});
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const [sat, setSat] = useState(true);
  const [ready, setReady] = useState(false);
  const lat = +(value.latitude ?? NaN), lng = +(value.longitude ?? NaN);
  const has = isFinite(lat) && isFinite(lng) && value.latitude !== '' && value.longitude !== '';
  const square = value.shape === 'SQUARE';

  useEffect(() => {
    let off = false;
    import('leaflet').then(mod => {
      if (off || !box.current || map.current) return;
      L.current = mod;
      const m = mod.map(box.current, { zoomControl: true }).setView(has ? [lat, lng] : [20.59, 78.96], has ? 19 : 5);
      m.on('click', (e: Leaflet.LeafletMouseEvent) => { const { value: v, onChange: f } = latest.current; f({ ...v, latitude: +e.latlng.lat.toFixed(6), longitude: +e.latlng.lng.toFixed(6) }); });
      map.current = m;
      setReady(true);
    });
    return () => { off = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, Lf = L.current; if (!m || !Lf) return;
    layers.current.tiles?.remove();
    layers.current.tiles = sat
      ? Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 19, attribution: 'Imagery © Esri' })
      : Lf.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: 19, attribution: '© OpenStreetMap' });
    layers.current.tiles.addTo(m);
  }, [sat, ready]);

  useEffect(() => {
    const m = map.current, Lf = L.current; if (!m || !Lf) return;
    layers.current.shape?.remove(); layers.current.pin?.remove();
    if (!has) return;
    const style = { color: '#16845B', weight: 2, fillOpacity: 0.18 };
    layers.current.shape = square
      ? Lf.polygon(squareCorners({ latitude: lat, longitude: lng, northM: value.northM ?? 20, southM: value.southM ?? 20, eastM: value.eastM ?? 20, westM: value.westM ?? 20, rotationDeg: value.rotationDeg }), style).addTo(m)
      : Lf.circle([lat, lng], { radius: +(value.radiusM || 150), ...style }).addTo(m);
    const icon = Lf.divIcon({ className: '', html: '<div style="width:14px;height:14px;border-radius:50%;background:#16845B;border:2px solid #fff;box-shadow:0 0 0 1px #16845B"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });
    const pin = Lf.marker([lat, lng], { draggable: true, icon }).addTo(m);
    pin.on('dragend', () => { const p = pin.getLatLng(); const { value: v, onChange: f } = latest.current; f({ ...v, latitude: +p.lat.toFixed(6), longitude: +p.lng.toFixed(6) }); });
    layers.current.pin = pin;
  }, [ready, lat, lng, square, value.radiusM, value.northM, value.southM, value.eastM, value.westM, value.rotationDeg]);

  /** Jump the map to the entered coordinates. */
  const centre = () => { if (has) map.current?.setView([lat, lng], square ? 20 : 18); };
  useEffect(() => { if (ready && has) centre(); }, [ready]);

  const side = (k: 'northM' | 'southM' | 'eastM' | 'westM', d: number) => onChange({ ...value, [k]: Math.max(5, Math.round(((value[k] ?? 20) + d) * 10) / 10) });
  const all = (d: number) => onChange({ ...value, ...Object.fromEntries((['northM', 'southM', 'eastM', 'westM'] as const).map(k => [k, Math.max(5, Math.round(((value[k] ?? 20) + d) * 10) / 10)])) });
  const turn = (d: number) => onChange({ ...value, rotationDeg: (((value.rotationDeg || 0) + d) % 360 + 360) % 360 });
  const toSquare = () => {
    const r = Math.max(10, Math.round(+(value.radiusM || 30) / 2));
    onChange({ ...value, shape: 'SQUARE', northM: value.northM ?? r, southM: value.southM ?? r, eastM: value.eastM ?? r, westM: value.westM ?? r, rotationDeg: value.rotationDeg ?? 0 });
    setTimeout(() => has && map.current?.setView([lat, lng], 20), 0);
  };
  const Step = ({ label, k }: { label: string; k: 'northM' | 'southM' | 'eastM' | 'westM' }) => (
    <div className="zone-step"><span>{label}</span><button type="button" className="btn sm" onClick={() => side(k, -1)}>−1 m</button><b>{(value[k] ?? 20).toFixed(1)} m</b><button type="button" className="btn sm" onClick={() => side(k, 1)}>+1 m</button></div>
  );
  const w = (value.eastM ?? 20) + (value.westM ?? 20), h = (value.northM ?? 20) + (value.southM ?? 20);

  return <div className="zone-editor">
    <div className="row" style={{ flexWrap: 'wrap', marginBottom: 8 }}>
      <div className="tabs"><button type="button" className={!square ? 'on' : ''} onClick={() => onChange({ ...value, shape: 'CIRCLE' })}>Circle</button><button type="button" className={square ? 'on' : ''} onClick={toSquare}>Square on building</button></div>
      <div className="tabs"><button type="button" className={sat ? 'on' : ''} onClick={() => setSat(true)}>Satellite</button><button type="button" className={!sat ? 'on' : ''} onClick={() => setSat(false)}>Street</button></div>
      <button type="button" className="btn sm" onClick={centre} disabled={!has}>Go to office</button>
      <span className="small muted">Click the map or drag the green pin to set the centre of the building.</span>
    </div>
    <div ref={box} className="zone-map" />
    {square ? <div className="zone-controls">
      <Step label="North side" k="northM" /><Step label="South side" k="southM" /><Step label="East side" k="eastM" /><Step label="West side" k="westM" />
      <div className="zone-step"><span>All sides</span><button type="button" className="btn sm" onClick={() => all(-1)}>−1 m</button><b>{w.toFixed(0)} × {h.toFixed(0)} m</b><button type="button" className="btn sm" onClick={() => all(1)}>+1 m</button></div>
      <div className="zone-step"><span>Turn</span><button type="button" className="btn sm" onClick={() => turn(-5)}>−5°</button><button type="button" className="btn sm" onClick={() => turn(-1)}>−1°</button><b>{(value.rotationDeg || 0).toFixed(0)}°</b><button type="button" className="btn sm" onClick={() => turn(1)}>+1°</button><button type="button" className="btn sm" onClick={() => turn(5)}>+5°</button></div>
      <p className="small muted" style={{ gridColumn: '1 / -1' }}>Line the square up with the building walls. Add a few metres for GPS drift indoors (phones can be off by 10–30 m).</p>
    </div> : <div className="zone-controls">
      <div className="zone-step"><span>Radius</span><button type="button" className="btn sm" onClick={() => onChange({ ...value, radiusM: Math.max(20, +(value.radiusM || 150) - 10) })}>−10 m</button><b>{+(value.radiusM || 150)} m</b><button type="button" className="btn sm" onClick={() => onChange({ ...value, radiusM: +(value.radiusM || 150) + 10 })}>+10 m</button></div>
    </div>}
  </div>;
}
