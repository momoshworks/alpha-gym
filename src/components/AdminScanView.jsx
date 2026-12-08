import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { AlertTriangle, Camera, CheckCircle2, Maximize2, Minimize2, QrCode, Snowflake, XCircle } from 'lucide-react';
import { scanMemberGate } from '../utils/cloudDb';

function playBeep(granted) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = granted ? 'sine' : 'sawtooth';
    osc.frequency.value = granted ? 880 : 240;
    gain.gain.value = 0.14;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, granted ? 180 : 320);
  } catch {
    // Ignore audio error
  }
}

export default function AdminScanView({ initialFullscreen = false, gateLogs = [], onLogged }) {
  const [fullscreen, setFullscreen] = useState(initialFullscreen);
  const [manualId, setManualId] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const resetTimerRef = useRef(null);
  const lastCodeRef = useRef({ code: '', at: 0 });

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleScanCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code) return;
      const now = Date.now();
      if (lastCodeRef.current.code === code && now - lastCodeRef.current.at < 2500) return;
      lastCodeRef.current = { code, at: now };

      setScanning(true);
      const res = await scanMemberGate(code);
      setScanning(false);

      if (res.ok) {
        setResult(res);
        playBeep(Boolean(res.granted));
        onLogged?.();
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => {
          setResult(null);
          setManualId('');
        }, 3000);
      }
    },
    [onLogged]
  );

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const tick = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code?.data) {
            handleScanCode(code.data);
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError('تعذر فتح الكاميرا — تأكد من السماح بإذن الكاميرا أو استخدم الإدخال اليدوي.');
      stopCamera();
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [stopCamera]);

  const statusColors = {
    active: { color: 'var(--success)', label: 'دخول مسموح — اشتراك ساري', Icon: CheckCircle2 },
    expiring: { color: 'var(--warning)', label: 'دخول مسموح — ينتهي قريبًا', Icon: AlertTriangle },
    frozen: { color: 'var(--frozen)', label: 'الاشتراك مجمد', Icon: Snowflake },
    expired: { color: 'var(--danger)', label: 'الاشتراك منتهي', Icon: XCircle },
    not_found: { color: 'var(--danger)', label: 'كود غير موجود', Icon: XCircle },
  };

  const currentMeta = result ? statusColors[result.status] || statusColors.not_found : null;

  const scannerBody = (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: fullscreen ? '1.5rem' : '1.2rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <QrCode size={22} />
            <span>بوابة فحص العضوية (QR)</span>
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>
            امسح كود العضو بالكاميرا أو اكتب رقم العضوية — يتم إعادة التهيئة تلقائيًا بعد 3 ثوانٍ.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!cameraActive ? (
            <button type="button" className="btn btn-primary" onClick={startCamera}>
              <Camera size={16} />
              <span>تشغيل الكاميرا</span>
            </button>
          ) : (
            <button type="button" className="btn btn-outline" onClick={stopCamera}>
              إيقاف الكاميرا
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={() => setFullscreen((v) => !v)}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            <span>{fullscreen ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}</span>
          </button>
        </div>
      </div>

      {cameraError && <p style={{ color: 'var(--danger)', fontSize: 14 }}>{cameraError}</p>}

      {cameraActive && (
        <div className="card" style={{ padding: 10, maxWidth: 480, marginInline: 'auto', width: '100%' }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', borderRadius: 'var(--radius-sm)', maxHeight: 300, objectFit: 'cover' }} />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
      )}

      {/* Manual Entry */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleScanCode(manualId);
        }}
        style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
      >
        <input
          dir="ltr"
          className="form-input"
          style={{ flex: '1 1 220px', fontSize: 18, paddingBlock: 12 }}
          placeholder="ALP-1042 أو REF-1042"
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
        />
        <button type="submit" disabled={scanning} className="btn btn-primary" style={{ minWidth: 140 }}>
          {scanning ? 'جاري الفحص...' : 'فحص الدخول'}
        </button>
      </form>

      {/* Huge Result Card */}
      {result && currentMeta && (
        <div
          className="card"
          style={{
            borderWidth: 2,
            borderColor: currentMeta.color,
            textAlign: 'center',
            padding: 28,
          }}
        >
          <currentMeta.Icon size={56} style={{ color: currentMeta.color, marginInline: 'auto', marginBottom: 12 }} />
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: currentMeta.color }}>
            {currentMeta.label}
          </div>
          {result.member && (
            <div style={{ marginTop: 10, fontSize: '1.25rem', fontWeight: 700 }}>
              {result.member.name} ({result.member.id})
            </div>
          )}
          <div style={{ color: 'var(--text-muted)', fontSize: 16, marginTop: 6 }}>{result.reason}</div>
          {result.member?.plan && (
            <div style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 4 }}>
              {result.member.plan} — ينتهي {result.member.endDate}
            </div>
          )}
        </div>
      )}

      {/* Recent Scans */}
      {!fullscreen && gateLogs?.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10 }}>آخر عمليات المسح</h3>
          <div style={{ display: 'grid', gap: 6 }}>
            {gateLogs.slice(0, 12).map((l) => (
              <div
                key={l.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-2)',
                  fontSize: 13.5,
                }}
              >
                <div>
                  <strong>{l.memberName}</strong>{' '}
                  <span style={{ color: 'var(--text-muted)' }}>({l.memberId})</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: l.granted ? 'var(--success)' : 'var(--danger)', fontWeight: 700 }}>
                    {l.reason}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{l.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  if (fullscreen) {
    return <div className="scan-fullscreen">{scannerBody}</div>;
  }
  return scannerBody;
}
