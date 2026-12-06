import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, Upload } from 'lucide-react';
import {
  createAdminMedia,
  deleteAdminMedia,
  fetchAdminMedia,
  reorderAdminMedia,
  updateAdminMedia,
  uploadMediaToR2,
} from '../utils/cloudDb';

export default function AdminVideosTab() {
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');
  const [form, setForm] = useState({
    titleAr: '',
    titleEn: '',
    type: 'gallery',
    videoUrlMp4: '',
    videoUrlWebm: '',
    posterUrl: './gym-deadlift.webp',
    isActive: true,
  });

  const loadMedia = useCallback(async () => {
    const list = await fetchAdminMedia();
    setItems(list);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAdminMedia().then((list) => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      titleAr: '',
      titleEn: '',
      type: 'gallery',
      videoUrlMp4: '',
      videoUrlWebm: '',
      posterUrl: './gym-deadlift.webp',
      isActive: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await updateAdminMedia(editingId, form);
    } else {
      await createAdminMedia({ ...form, sortOrder: items.length + 1 });
    }
    resetForm();
    loadMedia();
  };

  const handleToggleActive = async (item) => {
    await updateAdminMedia(item.id, { isActive: !item.isActive });
    loadMedia();
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`حذف الفيديو "${item.titleAr}"؟`)) return;
    await deleteAdminMedia(item.id);
    loadMedia();
  };

  const applyReorder = async (nextList) => {
    setItems(nextList);
    await reorderAdminMedia(nextList.map((i) => i.id));
  };

  const moveItem = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    await applyReorder(copy);
  };

  const handleDrop = async (targetId) => {
    if (!dragId || dragId === targetId) return;
    const fromIdx = items.findIndex((i) => i.id === dragId);
    const toIdx = items.findIndex((i) => i.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...items];
    const [removed] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, removed);
    setDragId(null);
    await applyReorder(copy);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('جاري الرفع...');
    const res = await uploadMediaToR2(file);
    if (res.ok && res.url) {
      setUploadStatus('تم الرفع بنجاح!');
      if (file.type.includes('webm')) {
        setForm((f) => ({ ...f, videoUrlWebm: res.url }));
      } else {
        setForm((f) => ({ ...f, videoUrlMp4: res.url }));
      }
    } else {
      setUploadStatus(res.error || 'تعذر الرفع — يمكنك لصق رابط الفيديو مباشرة.');
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
          {editingId ? 'تعديل فيديو' : 'إضافة فيديو تحفيزي'}
        </h2>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-title-ar">
              العنوان بالعربي
            </label>
            <input
              id="vid-title-ar"
              required
              className="form-input"
              value={form.titleAr}
              onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-title-en">
              Title (English)
            </label>
            <input
              id="vid-title-en"
              className="form-input"
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-type">
              المكان في الموقع
            </label>
            <select
              id="vid-type"
              className="form-select"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="gallery">معرض الفيديوهات (اتمرن مع الأبطال)</option>
              <option value="hero">فيديو الهيرو الرئيسي</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-mp4">
              رابط MP4 (أو ارفع لـ R2)
            </label>
            <input
              id="vid-mp4"
              className="form-input"
              placeholder="./assets/videos/clip.mp4 or https://pub-...r2.dev/clip.mp4"
              value={form.videoUrlMp4}
              onChange={(e) => setForm({ ...form, videoUrlMp4: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-webm">
              رابط WebM (اختياري)
            </label>
            <input
              id="vid-webm"
              className="form-input"
              placeholder="./assets/videos/clip.webm"
              value={form.videoUrlWebm}
              onChange={(e) => setForm({ ...form, videoUrlWebm: e.target.value })}
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="vid-poster">
              رابط صورة البوستر (WebP)
            </label>
            <input
              id="vid-poster"
              required
              className="form-input"
              value={form.posterUrl}
              onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
            />
          </div>

          <div className="form-field">
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', width: 'fit-content' }}>
              <Upload size={14} /> رفع ملف إلى R2
              <input type="file" accept="video/mp4,video/webm" hidden onChange={handleFileUpload} />
            </label>
            {uploadStatus && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{uploadStatus}</span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <Plus size={15} /> {editingId ? 'حفظ التعديل' : 'إضافة الفيديو'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="btn btn-outline">
                إلغاء
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
          الفيديوهات الحالية ({items.length}) — اسحب لإعادة الترتيب
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map((item, idx) => (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragId(item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(item.id)}
              style={{
                padding: 12,
                background: 'var(--surface-2)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <img
                  src={item.posterUrl}
                  alt={item.titleAr}
                  width={84}
                  height={56}
                  style={{ width: 84, height: 56, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{item.titleAr}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {item.type === 'hero' ? 'Hero' : 'Gallery'} ·{' '}
                    {item.isActive ? 'نشط' : 'مخفي'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setEditingId(item.id);
                    setForm({
                      titleAr: item.titleAr,
                      titleEn: item.titleEn,
                      type: item.type,
                      videoUrlMp4: item.videoUrlMp4 || '',
                      videoUrlWebm: item.videoUrlWebm || '',
                      posterUrl: item.posterUrl,
                      isActive: item.isActive,
                    });
                  }}
                >
                  <Edit3 size={13} /> تعديل
                </button>
                <button
                  type="button"
                  className="btn btn-surface btn-sm"
                  onClick={() => handleToggleActive(item)}
                >
                  {item.isActive ? 'إخفاء' : 'تفعيل'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => handleDelete(item)}
                >
                  <Trash2 size={13} /> حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
