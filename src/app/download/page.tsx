'use client';
import { useEffect, useState } from 'react';
import { Download, Smartphone, Apple, ShieldCheck, Share, SquarePlus, Globe } from 'lucide-react';

export default function DownloadPage() {
  const [a, setA] = useState<any>(null); const [i, setI] = useState<any>(null); const [isIOS, setIOS] = useState(false);
  useEffect(() => {
    setIOS(/iPhone|iPad|iPod/.test(navigator.userAgent));
    fetch('/api/app/latest?platform=ANDROID&build=0').then(r => r.json()).then(setA).catch(() => {});
    fetch('/api/app/latest?platform=IOS&build=0').then(r => r.json()).then(setI).catch(() => {});
  }, []);
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 440, display: 'grid', gap: 12 }}>
        <div style={{ textAlign: 'center' }}><img src="/logo.png" alt="Rarevo" style={{ width: 130, height: 130 }} /><h1>RarevoAtt</h1><div className="muted small">Employee attendance app</div></div>
        <div className="card" style={{ display: 'grid', gap: 10, order: isIOS ? 2 : 1 }}>
          <div className="row"><Smartphone size={18} color="var(--primary)" /><h2>Android</h2>{a?.version && <span className="badge b-PRESENT" style={{ marginLeft: 'auto' }}>v{a.version}</span>}</div>
          {a?.updateAvailable ? <>
            <a className="btn primary" style={{ justifyContent: 'center', height: 42 }} href="/api/app/download/android"><Download size={16} />Download APK</a>
            {a.notes && <div className="small muted">What's new: {a.notes}</div>}
            <ol className="small muted" style={{ paddingLeft: 18, display: 'grid', gap: 3 }}><li>Tap Download APK and open the file.</li><li>If asked, allow "Install unknown apps" for your browser.</li><li>Install, open RarevoAtt and sign in with the Employee ID from your admin.</li><li>Future updates appear inside the app. Tap Update.</li></ol>
          </> : <div className="small muted">Android app coming soon.</div>}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, order: isIOS ? 1 : 2 }}>
          <div className="row"><Apple size={18} /><h2>iPhone</h2>{i?.version && <span className="badge b-PRESENT" style={{ marginLeft: 'auto' }}>v{i.version}</span>}</div>
          <a className="btn primary" style={{ justifyContent: 'center', height: 42 }} href="/app/"><Globe size={16} />Open the RarevoAtt web app</a>
          <ol className="small muted" style={{ paddingLeft: 18, display: 'grid', gap: 3 }}>
            <li>Open this page in <b>Safari</b> and tap <b>Open the RarevoAtt web app</b>.</li>
            <li>Tap <Share size={12} style={{ verticalAlign: -2 }} /> <b>Share</b>, then <SquarePlus size={12} style={{ verticalAlign: -2 }} /> <b>Add to Home Screen</b>.</li>
            <li>Open RarevoAtt from your home screen, sign in, and allow location, camera and notifications.</li>
          </ol>
          <div className="small muted">Works on any phone or computer browser too. Same screens as the Android app.</div>
          {i?.downloadUrl && <a className="btn" style={{ justifyContent: 'center' }} href={i.downloadUrl}>Install via TestFlight / App Store</a>}
        </div>
        <div className="row small muted" style={{ justifyContent: 'center', order: 3 }}><ShieldCheck size={14} />Official RarevoAtt app from your company</div>
      </div>
    </div>
  );
}
