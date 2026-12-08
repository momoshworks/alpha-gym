import { useEffect, useState } from 'react';
import { Banknote, QrCode, RefreshCw, UserPlus, Users, AlertTriangle } from 'lucide-react';
import { fetchTodayDashboard } from '../utils/cloudDb';

export default function AdminTodayTab({
  isOwner = true,
  onNavigateTab,
  onQuickAddMember,
  onQuickAddRegistrant,
  onOpenMemberProfile,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetchTodayDashboard();
    if (res.ok) setData(res);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Quick Actions */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>ملخص اليوم</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>
            {data?.today || 'متابعة سريعة للاشتراكات، المسجلين، وبوابة الدخول'}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={onQuickAddMember}>
            <UserPlus size={16} />
            <span>عضو جديد</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={() => onNavigateTab('scan', { fullscreen: true })}>
            <QrCode size={16} />
            <span>مسح QR البوابة</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={onQuickAddRegistrant}>
            <Users size={16} />
            <span>إضافة مسجل</span>
          </button>
          <button type="button" className="btn btn-outline" onClick={load} title="تحديث">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Clickable Stat Cards */}
      {loading && !data ? (
        <div className="grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card" style={{ height: 100, opacity: 0.6 }}>
              جاري التحميل...
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-4">
          <button
            type="button"
            className="card"
            style={{ textAlign: 'start', borderColor: data?.expiringCount > 0 ? 'var(--warning)' : 'var(--border)' }}
            onClick={() => onNavigateTab('members', { filter: 'expiring' })}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>ينتهي خلال 3 أيام</span>
              <AlertTriangle size={17} style={{ color: 'var(--warning)' }} />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>{data?.expiringCount ?? 0}</div>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>منتهي: {data?.expiredCount ?? 0}</span>
          </button>

          <button
            type="button"
            className="card"
            style={{ textAlign: 'start', borderColor: data?.newRegistrationsCount > 0 ? 'var(--accent)' : 'var(--border)' }}
            onClick={() => onNavigateTab('registrants', { status: 'new' })}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>مسجلون بانتظار اتصال</span>
              <Users size={17} style={{ color: 'var(--accent-text)' }} />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>{data?.newRegistrationsCount ?? 0}</div>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>اضغط للمتابعة</span>
          </button>

          <button
            type="button"
            className="card"
            style={{ textAlign: 'start' }}
            onClick={() => onNavigateTab('scan')}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>دخول البوابة اليوم</span>
              <QrCode size={17} style={{ color: 'var(--success)' }} />
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>{data?.todayScansCount ?? 0}</div>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>اضغط لفتح شاشة المسح</span>
          </button>

          {isOwner && (
            <button
              type="button"
              className="card"
              style={{ textAlign: 'start' }}
              onClick={() => onNavigateTab('payments')}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>دخل اليوم</span>
                <Banknote size={17} style={{ color: 'var(--success)' }} />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>
                {data?.todayIncome?.total ?? 0} <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>ج</span>
              </div>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                عمليات اليوم: {data?.todayIncome?.count ?? 0}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Two columns: Expiring Soon + New Registrants */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>أعضاء ينتهي اشتراكهم قريبًا</h3>
            <button type="button" className="btn btn-outline" style={{ paddingBlock: 5, paddingInline: 10, fontSize: 13 }} onClick={() => onNavigateTab('reminders')}>
              تذكيرات واتساب
            </button>
          </div>
          {!data?.expiringSoon?.length ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد أعضاء ينتهي اشتراكهم خلال 3 أيام.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {data.expiringSoon.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-2)',
                  }}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenMemberProfile(m.id)}
                      style={{ fontWeight: 700, textDecoration: 'underline' }}
                    >
                      {m.name}
                    </button>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {m.plan} — ينتهي {m.endDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ paddingBlock: 5, paddingInline: 10, fontSize: 12.5 }}
                    onClick={() => onOpenMemberProfile(m.id)}
                  >
                    تجديد
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>مسجلون جدد بانتظار التواصل</h3>
            <button type="button" className="btn btn-outline" style={{ paddingBlock: 5, paddingInline: 10, fontSize: 13 }} onClick={() => onNavigateTab('registrants', { status: 'new' })}>
              عرض الكل
            </button>
          </div>
          {!data?.recentNewRegistrations?.length ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا يوجد مسجلون جدد بانتظار الاتصال.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {data.recentNewRegistrations.map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-2)',
                  }}
                >
                  <div>
                    <strong>{r.fullName}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }} dir="ltr">
                      {r.phone}
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${String(r.phone || '').replace(/[^\d]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                    style={{ paddingBlock: 5, paddingInline: 10, fontSize: 12.5 }}
                  >
                    واتساب
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
