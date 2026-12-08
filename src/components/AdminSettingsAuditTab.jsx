import { useEffect, useState } from 'react';
import { Download, Plus, Save, Trash2, Upload } from 'lucide-react';
import {
  createAdminUser,
  deleteAdminPlan,
  deleteAdminUser,
  fetchAdminPlans,
  fetchAdminSettings,
  fetchAdminTemplates,
  fetchAdminUsers,
  fetchAuditLogs,
  importMembersCsv,
  saveAdminPlan,
  saveAdminSettings,
  saveAdminTemplates,
} from '../utils/cloudDb';

export default function AdminSettingsAuditTab({ members = [], onImported }) {
  const [settings, setSettings] = useState({});
  const [plans, setPlans] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');

  const [newPlan, setNewPlan] = useState({ nameAr: '', nameEn: '', durationDays: 30, price: 200, featuresAr: '' });
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'receptionist' });
  const [csvPreview, setCsvPreview] = useState([]);
  const [csvErrors, setCsvErrors] = useState([]);

  const loadAll = async () => {
    const [sRes, pRes, tRes, uRes, aRes] = await Promise.all([
      fetchAdminSettings(),
      fetchAdminPlans(),
      fetchAdminTemplates(),
      fetchAdminUsers(),
      fetchAuditLogs(),
    ]);
    if (sRes.ok) setSettings(sRes.settings || {});
    if (pRes.ok) setPlans(pRes.plans || []);
    if (tRes.ok) setTemplates(tRes.templates || []);
    if (uRes.ok) setUsers(uRes.users || []);
    if (aRes.ok) setAuditLogs(aRes.logs || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const res = await saveAdminSettings(settings);
    setStatusMsg(res.ok ? 'تم حفظ الإعدادات بنجاح' : res.error || 'فشل الحفظ');
  };

  const handleSavePlan = async (plan) => {
    const res = await saveAdminPlan(plan);
    if (res.ok) {
      setStatusMsg('تم حفظ الباقة');
      loadAll();
    }
  };

  const handleAddPlan = async (e) => {
    e.preventDefault();
    const res = await saveAdminPlan({
      ...newPlan,
      featuresAr: newPlan.featuresAr.split('\n').map((s) => s.trim()).filter(Boolean),
      featuresEn: newPlan.featuresAr.split('\n').map((s) => s.trim()).filter(Boolean),
    });
    if (res.ok) {
      setNewPlan({ nameAr: '', nameEn: '', durationDays: 30, price: 200, featuresAr: '' });
      loadAll();
    }
  };

  const handleSaveTemplates = async () => {
    const res = await saveAdminTemplates(templates);
    setStatusMsg(res.ok ? 'تم حفظ قوالب الرسائل' : res.error || 'فشل الحفظ');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const res = await createAdminUser(newUser);
    if (res.ok) {
      setNewUser({ username: '', password: '', role: 'receptionist' });
      setStatusMsg('تم إضافة المستخدم');
      loadAll();
    } else {
      setStatusMsg(res.error || 'فشل الإضافة');
    }
  };

  const handleCsvFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      setCsvErrors(['الملف فارغ أو لا يحتوي على صفوف بيانات.']);
      return;
    }
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const parsed = [];
    const errors = [];
    lines.slice(1).forEach((line, idx) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const row = Object.fromEntries(headers.map((h, i) => [h, cols[i] || '']));
      if (!row.name) {
        errors.push(`صف ${idx + 2}: الاسم مفقود`);
      } else {
        parsed.push(row);
      }
    });
    setCsvPreview(parsed);
    setCsvErrors(errors);
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview.length) return;
    const res = await importMembersCsv(csvPreview);
    if (res.ok) {
      setStatusMsg(`تم استيراد ${res.imported} عضو بنجاح`);
      setCsvPreview([]);
      onImported?.();
    }
  };

  const exportFullBackup = () => {
    const backup = { exportedAt: new Date().toISOString(), settings, plans, templates, members };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alpha-club-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {statusMsg && (
        <div className="card" style={{ borderColor: 'var(--success)', color: 'var(--success)', fontWeight: 700 }}>
          {statusMsg}
        </div>
      )}

      {/* 1. Gym Settings */}
      <form className="card" onSubmit={handleSaveSettings} style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>إعدادات النادي العامة</h2>
          <button type="button" className="btn btn-outline" onClick={exportFullBackup}>
            <Download size={15} />
            <span>نسخة احتياطية JSON</span>
          </button>
        </div>
        <div className="grid-3" style={{ gap: 10 }}>
          <div>
            <label className="form-label" htmlFor="set-name">اسم النادي (عربي)</label>
            <input id="set-name" className="form-input" value={settings.gym_name_ar || ''} onChange={(e) => setSettings({ ...settings, gym_name_ar: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="set-wa">رقم الواتساب (بدون +)</label>
            <input id="set-wa" dir="ltr" className="form-input" value={settings.whatsapp_number || ''} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="set-hours">مواعيد العمل (عربي)</label>
            <input id="set-hours" className="form-input" value={settings.hours_ar || ''} onChange={(e) => setSettings({ ...settings, hours_ar: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="set-trial">تفعيل اليوم التجريبي</label>
            <select id="set-trial" className="form-select" value={settings.trial_enabled || 'true'} onChange={(e) => setSettings({ ...settings, trial_enabled: e.target.value })}>
              <option value="true">مفعل</option>
              <option value="false">معطل</option>
            </select>
          </div>
          <div>
            <label className="form-label" htmlFor="set-trial-days">أيام التجربة</label>
            <input id="set-trial-days" type="number" className="form-input" value={settings.trial_days || '1'} onChange={(e) => setSettings({ ...settings, trial_days: e.target.value })} />
          </div>
          <div>
            <label className="form-label" htmlFor="set-ref-days">مكافأة الإحالة (أيام)</label>
            <input id="set-ref-days" type="number" className="form-input" value={settings.referral_bonus_days || '7'} onChange={(e) => setSettings({ ...settings, referral_bonus_days: e.target.value })} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" style={{ justifySelf: 'start' }}>
          <Save size={15} />
          <span>حفظ الإعدادات</span>
        </button>
      </form>

      {/* 2. Plans CRUD */}
      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>الباقات والأسعار (تظهر تلقائيًا في صفحة الاشتراكات)</h3>
        <div className="grid-3" style={{ gap: 10 }}>
          {plans.map((p) => (
            <div key={p.id} style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', display: 'grid', gap: 8 }}>
              <input
                className="form-input"
                value={p.nameAr}
                onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, nameAr: e.target.value } : x)))}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="number"
                  className="form-input"
                  value={p.price}
                  onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, price: Number(e.target.value) } : x)))}
                />
                <input
                  type="number"
                  className="form-input"
                  value={p.durationDays}
                  onChange={(e) => setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, durationDays: Number(e.target.value) } : x)))}
                />
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-primary" style={{ flex: 1, paddingBlock: 6 }} onClick={() => handleSavePlan(p)}>حفظ</button>
                <button type="button" className="btn btn-outline" style={{ paddingBlock: 6 }} onClick={async () => { await deleteAdminPlan(p.id); loadAll(); }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddPlan} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input className="form-input" style={{ flex: '1 1 160px' }} placeholder="اسم الباقة الجديدة" required value={newPlan.nameAr} onChange={(e) => setNewPlan({ ...newPlan, nameAr: e.target.value })} />
          <input type="number" className="form-input" style={{ width: 110 }} placeholder="السعر" required value={newPlan.price} onChange={(e) => setNewPlan({ ...newPlan, price: Number(e.target.value) })} />
          <input type="number" className="form-input" style={{ width: 110 }} placeholder="الأيام" required value={newPlan.durationDays} onChange={(e) => setNewPlan({ ...newPlan, durationDays: Number(e.target.value) })} />
          <button type="submit" className="btn btn-outline">
            <Plus size={15} /> إضافة باقة
          </button>
        </form>
      </div>

      {/* 3. Message Templates */}
      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>قوالب رسائل واتساب (المتغيرات: {'{name}'}, {'{plan}'}, {'{end_date}'})</h3>
        {templates.map((tpl) => (
          <div key={tpl.key} style={{ display: 'grid', gap: 6 }}>
            <label className="form-label">{tpl.titleAr} ({tpl.key})</label>
            <textarea
              rows={2}
              className="form-textarea"
              value={tpl.bodyAr}
              onChange={(e) => setTemplates((prev) => prev.map((x) => (x.key === tpl.key ? { ...x, bodyAr: e.target.value } : x)))}
            />
          </div>
        ))}
        <button type="button" className="btn btn-primary" style={{ justifySelf: 'start' }} onClick={handleSaveTemplates}>
          <Save size={15} /> حفظ القوالب
        </button>
      </div>

      {/* 4. Admin Users (Owner / Receptionist) + CSV Import */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>مستخدمو الإدارة والصلاحيات</h3>
          <form onSubmit={handleCreateUser} style={{ display: 'grid', gap: 8 }}>
            <input className="form-input" placeholder="اسم المستخدم" required value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} />
            <input type="password" className="form-input" placeholder="كلمة المرور (4+ أحرف)" required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
            <select className="form-select" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
              <option value="receptionist">استقبال (Receptionist)</option>
              <option value="owner">مالك (Owner)</option>
            </select>
            <button type="submit" className="btn btn-primary">إضافة مستخدم</button>
          </form>
          <div style={{ display: 'grid', gap: 6 }}>
            {users.map((u) => (
              <div key={u.id} style={{ padding: 8, background: 'var(--surface-2)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span><strong>{u.username}</strong> — {u.role === 'owner' ? 'مالك' : 'استقبال'}</span>
                <button type="button" className="btn btn-outline" style={{ padding: 5 }} onClick={async () => { await deleteAdminUser(u.id); loadAll(); }}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>استيراد أعضاء من ملف CSV</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>الأعمدة المطلوبة: <code>name,phone,plan,price,startDate,endDate</code></p>
          <label className="btn btn-outline" style={{ justifySelf: 'start' }}>
            <Upload size={15} />
            <span>اختيار ملف CSV</span>
            <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => handleCsvFile(e.target.files?.[0])} />
          </label>
          {csvErrors.length > 0 && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{csvErrors.join(' | ')}</p>}
          {csvPreview.length > 0 && (
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ fontSize: 13.5, color: 'var(--success)' }}>جاهز للاستيراد: {csvPreview.length} عضو</p>
              <button type="button" className="btn btn-primary" onClick={handleConfirmCsvImport}>تأكيد الاستيراد إلى D1</button>
            </div>
          )}
        </div>
      </div>

      {/* 5. Audit Log */}
      <div className="card">
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 10 }}>سجل التدقيق (Audit Log)</h3>
        <div style={{ maxHeight: 300, overflowY: 'auto', display: 'grid', gap: 6, fontSize: 13 }}>
          {auditLogs.map((a) => (
            <div key={a.id} style={{ padding: 8, background: 'var(--surface-2)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span><strong>{a.user}</strong> ({a.role}) — {a.action} [{a.entity}: {a.entityId}]</span>
              <span dir="ltr" style={{ color: 'var(--text-muted)' }}>{a.createdAt?.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
