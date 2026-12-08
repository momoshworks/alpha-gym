import { useEffect, useState } from 'react';
import { Check, Gift, MessageCircle, RefreshCw } from 'lucide-react';
import { fetchReferrals, fetchReminders, grantReferralBonus, markMemberReminded } from '../utils/cloudDb';

function fillTemplate(tpl, member) {
  return String(tpl || '')
    .replace(/\{name\}/g, member.name || '')
    .replace(/\{plan\}/g, member.plan || '')
    .replace(/\{end_date\}/g, member.endDate || '');
}

export default function AdminRemindersReferralsTab({ onOpenMemberProfile }) {
  const [remData, setRemData] = useState({ expiringSoon: [], expired: [], templates: {} });
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    const [r1, r2] = await Promise.all([fetchReminders(), fetchReferrals()]);
    if (r1.ok) setRemData(r1);
    if (r2.ok) setReferrals(r2.referrals || []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleWhatsAppRemind = async (member, tplKey) => {
    const body = fillTemplate(remData.templates?.[tplKey]?.bodyAr || '', member);
    const digits = String(member.phone || '').replace(/[^\d]/g, '');
    const waPhone = digits.startsWith('0') ? `2${digits}` : digits;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(body)}`, '_blank', 'noopener,noreferrer');
    const res = await markMemberReminded(member.id);
    if (res.ok) loadAll();
  };

  const handleGrantBonus = async (refId) => {
    const res = await grantReferralBonus(refId);
    if (res.ok) loadAll();
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>تذكيرات التجديد وإحالات الأعضاء</h2>
        <button type="button" className="btn btn-outline" onClick={loadAll}>
          <RefreshCw size={15} />
          <span>تحديث</span>
        </button>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>جاري التحميل...</p>
      ) : (
        <>
          {/* Expiring in 3 days + Expired */}
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--warning)', marginBottom: 10 }}>
                ينتهي خلال 3 أيام ({remData.expiringSoon?.length || 0})
              </h3>
              {!remData.expiringSoon?.length ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد أعضاء ينتهي اشتراكهم خلال 3 أيام.</p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {remData.expiringSoon.map((m) => (
                    <div key={m.id} style={{ padding: 10, borderRadius: 8, background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <button type="button" onClick={() => onOpenMemberProfile(m.id)} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                          {m.name}
                        </button>
                        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                          {m.plan} — {m.endDate}
                          {m.remindedAt && <span style={{ color: 'var(--success)', marginInlineStart: 8 }}>✓ تم التذكير ({m.remindedAt.slice(0, 10)})</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn ${m.remindedAt ? 'btn-outline' : 'btn-primary'}`}
                        style={{ paddingBlock: 6, paddingInline: 10, fontSize: 12.5 }}
                        onClick={() => handleWhatsAppRemind(m, 'renewal_3days')}
                      >
                        <MessageCircle size={14} />
                        <span>{m.remindedAt ? 'إرسال مرة أخرى' : 'تذكير واتساب'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--danger)', marginBottom: 10 }}>
                اشتراكات منتهية ({remData.expired?.length || 0})
              </h3>
              {!remData.expired?.length ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا توجد اشتراكات منتهية.</p>
              ) : (
                <div style={{ display: 'grid', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                  {remData.expired.map((m) => (
                    <div key={m.id} style={{ padding: 10, borderRadius: 8, background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <button type="button" onClick={() => onOpenMemberProfile(m.id)} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                          {m.name}
                        </button>
                        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                          انتهى {m.endDate}
                          {m.remindedAt && <span style={{ color: 'var(--success)', marginInlineStart: 8 }}>✓ تم التذكير ({m.remindedAt.slice(0, 10)})</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn ${m.remindedAt ? 'btn-outline' : 'btn-primary'}`}
                        style={{ paddingBlock: 6, paddingInline: 10, fontSize: 12.5 }}
                        onClick={() => handleWhatsAppRemind(m, 'renewal_expired')}
                      >
                        <MessageCircle size={14} />
                        <span>{m.remindedAt ? 'إرسال مرة أخرى' : 'تذكير واتساب'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Referrals ("هات صاحبك") */}
          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Gift size={18} style={{ color: 'var(--accent-text)' }} />
              <span>إحالات الأعضاء — هات صاحبك ({referrals.length})</span>
            </h3>
            {!referrals.length ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا توجد إحالات مسجلة حتى الآن.</p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {referrals.map((r) => (
                  <div key={r.id} style={{ padding: 10, borderRadius: 8, background: 'var(--surface-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ fontSize: 13.5 }}>
                      <strong>{r.referrerName}</strong> ({r.referralCode}) ← دعا <strong>{r.referredMemberName || r.registrantName || 'مسجل جديد'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        المكافأة: +{r.bonusDays} أيام — {r.createdAt?.slice(0, 10)}
                      </div>
                    </div>
                    {r.bonusGrantedAt ? (
                      <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Check size={14} /> تم منح المكافأة
                      </span>
                    ) : (
                      <button type="button" className="btn btn-primary" style={{ paddingBlock: 6, paddingInline: 12, fontSize: 13 }} onClick={() => handleGrantBonus(r.id)}>
                        منح +{r.bonusDays} أيام للراعي
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
