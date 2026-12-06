import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  MessageCircle,
  Phone,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { GOAL_OPTIONS, REG_STATUS_OPTIONS, SOURCE_OPTIONS } from '../data/alphaData';
import {
  deleteAdminRegistration,
  fetchAdminRegistrations,
  updateAdminRegistration,
} from '../utils/cloudDb';

function statusBadgeClass(status) {
  switch (status) {
    case 'converted':
      return 'status-pill status-pill--active';
    case 'trial_booked':
    case 'contacted':
      return 'status-pill status-pill--expiring';
    case 'not_interested':
      return 'status-pill status-pill--expired';
    default:
      return 'status-pill status-pill--frozen';
  }
}

export default function AdminRegistrantsTab({ onNewCountChange, onConvertRequest, onViewMember }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortDir, setSortDir] = useState('desc');
  const [loading, setLoading] = useState(false);

  const limit = 15;

  const loadRows = useCallback(async () => {
    setLoading(true);
    const data = await fetchAdminRegistrations({
      q,
      status: statusFilter,
      source: sourceFilter,
      sort: sortDir,
      page,
      limit,
    });
    setLoading(false);
    if (!data) return;
    setRows(data.registrations || []);
    setTotal(data.total || 0);
    onNewCountChange?.(data.newCount || 0);
  }, [q, statusFilter, sourceFilter, sortDir, page, onNewCountChange]);

  useEffect(() => {
    let cancelled = false;
    fetchAdminRegistrations({
      q,
      status: statusFilter,
      source: sourceFilter,
      sort: sortDir,
      page,
      limit,
    }).then((data) => {
      if (cancelled || !data) return;
      setRows(data.registrations || []);
      setTotal(data.total || 0);
      onNewCountChange?.(data.newCount || 0);
    });
    return () => {
      cancelled = true;
    };
  }, [q, statusFilter, sourceFilter, sortDir, page, onNewCountChange]);

  const handleStatusChange = async (id, nextStatus) => {
    await updateAdminRegistration(id, { status: nextStatus });
    loadRows();
  };

  const handleAddNote = async (reg) => {
    const note = window.prompt('أضف ملاحظة للمسجل:', reg.notes || '');
    if (note === null) return;
    await updateAdminRegistration(reg.id, { notes: note });
    loadRows();
  };

  const handleDelete = async (reg) => {
    if (!window.confirm(`هل أنت متأكد من حذف تسجيل "${reg.fullName}"؟`)) return;
    await deleteAdminRegistration(reg.id);
    loadRows();
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Name', 'Phone', 'Goal', 'Preferred Time', 'Source', 'Status', 'Created At', 'Notes'];
    const escape = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [r.id, r.fullName, r.phone, r.goal, r.preferredTime, r.source, r.status, r.createdAt, r.notes]
          .map(escape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alpha-registrations-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              insetInlineStart: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            className="form-input"
            style={{ paddingInlineStart: 38 }}
            placeholder="بحث بالاسم أو الموبايل..."
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <select
            aria-label="Filter by status"
            className="form-select"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="all">كل الحالات</option>
            {REG_STATUS_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.labelAr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source"
            className="form-select"
            style={{ width: 'auto' }}
            value={sourceFilter}
            onChange={(e) => {
              setPage(1);
              setSourceFilter(e.target.value);
            }}
          >
            <option value="all">كل المصادر</option>
            {SOURCE_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.labelAr}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          >
            {sortDir === 'desc' ? 'الأحدث أولاً' : 'الأقدم أولاً'}
          </button>

          <button type="button" className="btn btn-surface btn-sm" onClick={handleExportCsv}>
            <Download size={14} /> تصدير CSV
          </button>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>المسجل</th>
              <th>الهدف والوقت</th>
              <th>المصدر والتاريخ</th>
              <th>الحالة</th>
              <th>الملاحظات</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((reg) => {
              const goalLabel = GOAL_OPTIONS.find((g) => g.id === reg.goal)?.labelAr || reg.goal;
              const srcLabel = SOURCE_OPTIONS.find((s) => s.id === reg.source)?.labelAr || reg.source;
              const waDigits = String(reg.phone || '').replace(/[^\d]/g, '');
              const waMsg = `أهلاً ${reg.fullName}، معك كابتن نادي ألفا (محلة زياد) بخصوص تسجيلك للتمرين والحصة التجريبية 💪`;
              return (
                <tr key={reg.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{reg.fullName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{reg.phone}</div>
                    {reg.memberId && (
                      <button
                        type="button"
                        onClick={() => onViewMember?.(reg.memberId)}
                        style={{
                          marginTop: 4,
                          fontSize: 11,
                          color: 'var(--success)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <ExternalLink size={12} /> عضو: {reg.memberId}
                      </button>
                    )}
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{goalLabel}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {reg.preferredTime || '—'}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{srcLabel}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {String(reg.createdAt || '').slice(0, 10)}
                    </div>
                  </td>
                  <td>
                    <select
                      aria-label={`Status for ${reg.fullName}`}
                      className="form-select"
                      style={{ minHeight: 38, padding: '4px 8px', fontSize: 12, width: 'auto' }}
                      value={reg.status}
                      onChange={(e) => handleStatusChange(reg.id, e.target.value)}
                    >
                      {REG_STATUS_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.labelAr}
                        </option>
                      ))}
                    </select>
                    <div style={{ marginTop: 4 }}>
                      <span className={statusBadgeClass(reg.status)}>
                        {REG_STATUS_OPTIONS.find((s) => s.id === reg.status)?.labelAr || reg.status}
                      </span>
                    </div>
                  </td>
                  <td style={{ maxWidth: 200 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>
                      {reg.notes || '—'}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddNote(reg)}
                      style={{ fontSize: 12, color: 'var(--accent)', marginTop: 4 }}
                    >
                      + ملاحظة
                    </button>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <a href={`tel:${reg.phone}`} className="btn btn-outline btn-sm" aria-label={`Call ${reg.fullName}`}>
                        <Phone size={14} />
                      </a>
                      <a
                        href={`https://wa.me/${waDigits}?text=${encodeURIComponent(waMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline btn-sm"
                        aria-label={`WhatsApp ${reg.fullName}`}
                      >
                        <MessageCircle size={14} />
                      </a>
                      {!reg.memberId && (
                        <button
                          type="button"
                          onClick={() => onConvertRequest?.(reg)}
                          className="btn btn-primary btn-sm"
                        >
                          <UserCheck size={14} /> تحويل لعضو
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(reg)}
                        className="btn btn-outline btn-sm"
                        aria-label={`Delete ${reg.fullName}`}
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                  لا توجد تسجيلات مطابقة.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 14,
          fontSize: 13,
          color: 'var(--text-muted)',
        }}
      >
        <span>
          إجمالي المسجلين: {total} · صفحة {page} من {totalPages}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn btn-outline btn-sm"
          >
            السابق
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn btn-outline btn-sm"
          >
            التالي
          </button>
        </div>
      </div>
    </div>
  );
}
