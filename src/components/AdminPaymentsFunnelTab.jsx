import { useEffect, useState } from 'react';
import { Download, Printer, RefreshCw, TrendingUp } from 'lucide-react';
import { fetchFunnel, fetchPayments } from '../utils/cloudDb';

const METHOD_LABELS = {
  cash: 'كاش',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي',
  card: 'بطاقة',
  other: 'أخرى',
};

export default function AdminPaymentsFunnelTab() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('all');
  const [paymentsData, setPaymentsData] = useState({ payments: [], summary: { total: 0, count: 0, byMethod: {} } });
  const [funnel, setFunnel] = useState({ counts: {}, conversionRate: 0, days: 30 });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [pRes, fRes] = await Promise.all([fetchPayments({ from, to, method }), fetchFunnel(30)]);
    if (pRes.ok) setPaymentsData(pRes);
    if (fRes.ok) setFunnel(fRes);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [from, to, method]);

  const exportCsv = () => {
    const header = ['id', 'memberId', 'memberName', 'amount', 'method', 'receivedBy', 'notes', 'createdAt'];
    const rows = (paymentsData.payments || []).map((p) =>
      header.map((k) => `"${String(p[k] ?? '').replace(/"/g, '""')}"`).join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alpha-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Funnel Card */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} style={{ color: 'var(--accent-text)' }} />
            <span>قمع التحويل لصفحة الاشتراكات (آخر {funnel.days} يوم — بدون بيانات شخصية)</span>
          </h2>
          <strong style={{ color: 'var(--success)' }}>نسبة التحويل: {funnel.conversionRate}%</strong>
        </div>
        <div className="grid-4">
          {[
            ['مشاهدة الصفحة', funnel.counts?.memberships_view || 0],
            ['اختيار باقة', funnel.counts?.plan_clicked || 0],
            ['بدء النموذج', funnel.counts?.form_started || 0],
            ['إتمام التسجيل', funnel.counts?.form_submitted || 0],
          ].map(([label, val]) => (
            <div key={label} style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)' }}>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{label}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Payments Filter & Summary */}
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'end', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <label className="form-label" htmlFor="pay-from">من</label>
              <input id="pay-from" type="date" className="form-input" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="pay-to">إلى</label>
              <input id="pay-to" type="date" className="form-input" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="pay-method">الطريقة</label>
              <select id="pay-method" className="form-select" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="all">الكل</option>
                <option value="cash">كاش</option>
                <option value="vodafone_cash">فودافون كاش</option>
                <option value="instapay">إنستا باي</option>
                <option value="card">بطاقة</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline" onClick={exportCsv}>
              <Download size={15} />
              <span>تصدير CSV</span>
            </button>
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              <Printer size={15} />
              <span>طباعة التقرير</span>
            </button>
            <button type="button" className="btn btn-outline" onClick={load}>
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: 12, borderRadius: 10, background: 'var(--surface-2)', marginBottom: 14 }}>
          <div><strong>الإجمالي:</strong> {paymentsData.summary?.total || 0} جنيه</div>
          <div><strong>العمليات:</strong> {paymentsData.summary?.count || 0}</div>
          {Object.entries(paymentsData.summary?.byMethod || {}).map(([k, v]) => (
            <div key={k} style={{ color: 'var(--text-muted)' }}>
              {METHOD_LABELS[k] || k}: <strong>{v} ج</strong>
            </div>
          ))}
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>جاري التحميل...</p>
        ) : !paymentsData.payments?.length ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>لا توجد مدفوعات مسجلة في هذه الفترة.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>العضو</th>
                  <th>المبلغ</th>
                  <th>الطريقة</th>
                  <th>المستلم</th>
                  <th>ملاحظات</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {paymentsData.payments.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.memberName || p.memberId}</strong></td>
                    <td>{p.amount} جنيه</td>
                    <td>{METHOD_LABELS[p.method] || p.method}</td>
                    <td>{p.receivedBy}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{p.notes}</td>
                    <td dir="ltr" style={{ fontSize: 13 }}>{p.createdAt?.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
