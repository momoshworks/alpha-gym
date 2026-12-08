import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, RefreshCw, X } from 'lucide-react';
import { fetchAdminPlans, fetchMemberProfile, renewMemberApi } from '../utils/cloudDb';

function addDays(dateStr, days) {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + Number(days || 30));
  return dt.toISOString().slice(0, 10);
}

export default function AdminMemberProfileModal({ memberId, isOwner, onClose, onRenewed }) {
  const [profile, setProfile] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Fast Renew state
  const [renewOpen, setRenewOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [price, setPrice] = useState(200);
  const [durationDays, setDurationDays] = useState(30);
  const [method, setMethod] = useState('cash');
  const [renewing, setRenewing] = useState(false);

  useEffect(() => {
    if (!memberId) return;
    let active = true;
    setLoading(true);
    Promise.all([fetchMemberProfile(memberId), fetchAdminPlans()]).then(([profRes, plansRes]) => {
      if (!active) return;
      if (profRes.ok) {
        setProfile(profRes);
        setPrice(Number(profRes.member?.price || 200));
        QRCode.toDataURL(profRes.member.id, { width: 220, margin: 1 }).then(setQrDataUrl).catch(() => {});
      }
      if (plansRes.ok && Array.isArray(plansRes.plans)) {
        setPlans(plansRes.plans);
        const match = plansRes.plans.find((p) => p.nameAr === profRes?.member?.plan) || plansRes.plans[0];
        if (match) {
          setSelectedPlanId(match.id);
          setDurationDays(match.durationDays);
          setPrice(match.price);
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [memberId]);

  if (!memberId) return null;

  const member = profile?.member;
  const today = new Date().toISOString().slice(0, 10);
  const previewStart = member && member.endDate >= today && !member.isFrozen ? addDays(member.endDate, 1) : today;
  const previewEnd = addDays(previewStart, durationDays);

  const handleRenewSubmit = async (e) => {
    e.preventDefault();
    setRenewing(true);
    const planObj = plans.find((p) => p.id === selectedPlanId);
    const res = await renewMemberApi(member.id, {
      planId: planObj?.id,
      planName: planObj?.nameAr || member.plan,
      durationDays,
      price,
      method,
    });
    setRenewing(false);
    if (res.ok) {
      setRenewOpen(false);
      onRenewed?.(res);
      const updated = await fetchMemberProfile(member.id);
      if (updated.ok) setProfile(updated);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="card" style={{ width: '100%', maxWidth: 780, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
            ملف العضو {member ? `— ${member.name}` : ''}
          </h2>
          <button type="button" className="btn btn-outline" style={{ padding: 6 }} onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>جاري تحميل ملف العضو...</p>
        ) : !member ? (
          <p style={{ color: 'var(--danger)' }}>تعذر تحميل بيانات العضو.</p>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {/* Summary + QR */}
            <div className="grid-2" style={{ alignItems: 'center' }}>
              <div style={{ display: 'grid', gap: 6, fontSize: 14.5 }}>
                <div><strong>الكود:</strong> <span dir="ltr">{member.id}</span></div>
                <div><strong>الموبايل:</strong> <span dir="ltr">{member.phone || '—'}</span></div>
                <div><strong>الباقة:</strong> {member.plan}</div>
                <div><strong>ينتهي في:</strong> <span dir="ltr">{member.endDate}</span></div>
                <div><strong>كود الإحالة (هات صاحبك):</strong> <code dir="ltr">{member.referralCode || `REF-${member.id}`}</code></div>
                {profile.registration && (
                  <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    مصدر التسجيل الأصلي: {profile.registration.source} ({profile.registration.createdAt?.slice(0, 10)})
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  <button type="button" className="btn btn-primary" onClick={() => setRenewOpen((v) => !v)}>
                    <RefreshCw size={15} />
                    <span>تجديد سريع</span>
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => window.print()}>
                    <Printer size={15} />
                    <span>طباعة إيصال</span>
                  </button>
                </div>
              </div>

              {qrDataUrl && (
                <div style={{ textAlign: 'center' }}>
                  <img src={qrDataUrl} alt={`QR ${member.id}`} style={{ width: 150, height: 150, marginInline: 'auto', borderRadius: 8 }} />
                  <a
                    href={qrDataUrl}
                    download={`${member.id}-qr.png`}
                    className="btn btn-outline"
                    style={{ marginTop: 8, paddingBlock: 5, paddingInline: 10, fontSize: 13 }}
                  >
                    <Download size={14} />
                    <span>تحميل كارت QR</span>
                  </a>
                </div>
              )}
            </div>

            {/* Fast Renew Form */}
            {renewOpen && (
              <form
                onSubmit={handleRenewSubmit}
                style={{ padding: 14, borderRadius: 'var(--radius-sm)', background: 'var(--surface-2)', border: '1px solid var(--accent)', display: 'grid', gap: 10 }}
              >
                <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>تجديد الاشتراك</h3>
                <div className="grid-3" style={{ gap: 10 }}>
                  <div>
                    <label className="form-label" htmlFor="rn-plan">الباقة</label>
                    <select
                      id="rn-plan"
                      className="form-select"
                      value={selectedPlanId}
                      onChange={(e) => {
                        const p = plans.find((x) => x.id === e.target.value);
                        setSelectedPlanId(e.target.value);
                        if (p) {
                          setDurationDays(p.durationDays);
                          setPrice(p.price);
                        }
                      }}
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.nameAr} ({p.price} ج)</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="rn-price">المبلغ (جنيه)</label>
                    <input
                      id="rn-price"
                      type="number"
                      className="form-input"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="form-label" htmlFor="rn-method">طريقة الدفع</label>
                    <select id="rn-method" className="form-select" value={method} onChange={(e) => setMethod(e.target.value)}>
                      <option value="cash">كاش</option>
                      <option value="vodafone_cash">فودافون كاش</option>
                      <option value="instapay">إنستا باي</option>
                      <option value="card">بطاقة</option>
                    </select>
                  </div>
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--accent-text)', fontWeight: 600 }}>
                  تاريخ الانتهاء الجديد بعد التجديد: <span dir="ltr">{previewEnd}</span>
                </p>
                <button type="submit" disabled={renewing} className="btn btn-primary">
                  {renewing ? 'جاري التجديد...' : 'تأكيد التجديد الآن'}
                </button>
              </form>
            )}

            {/* Subscription History & Attendance */}
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>سجل الاشتراكات ({profile.subscriptions?.length || 0})</h4>
                <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                  {(profile.subscriptions || []).map((s) => (
                    <div key={s.id} style={{ padding: 8, background: 'var(--surface-2)', borderRadius: 8 }}>
                      <strong>{s.plan_name}</strong> — {s.price} ج ({s.start_date} → {s.end_date})
                    </div>
                  ))}
                  {!profile.subscriptions?.length && <span style={{ color: 'var(--text-muted)' }}>لا يوجد سجل اشتراكات بعد.</span>}
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>آخر الزيارات ({profile.gateLogs?.length || 0})</h4>
                <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                  {(profile.gateLogs || []).map((l) => (
                    <div key={l.id} style={{ padding: 8, background: 'var(--surface-2)', borderRadius: 8, display: 'flex', justifyContent: 'space-between' }}>
                      <span>{l.createdAt?.slice(0, 10)} {l.time}</span>
                      <span style={{ color: l.granted ? 'var(--success)' : 'var(--danger)' }}>{l.reason}</span>
                    </div>
                  ))}
                  {!profile.gateLogs?.length && <span style={{ color: 'var(--text-muted)' }}>لا توجد زيارات مسجلة.</span>}
                </div>
              </div>
            </div>

            {isOwner && profile.payments?.length > 0 && (
              <div>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>المدفوعات ({profile.payments.length})</h4>
                <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                  {profile.payments.map((p) => (
                    <div key={p.id} style={{ padding: 8, background: 'var(--surface-2)', borderRadius: 8, display: 'flex', justifyContent: 'space-between' }}>
                      <span>{p.amount} جنيه ({p.method}) — {p.notes}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{p.created_at?.slice(0, 10)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
