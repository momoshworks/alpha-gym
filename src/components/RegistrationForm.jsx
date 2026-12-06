import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { GOAL_OPTIONS } from '../data/alphaData';
import { logWhatsAppClickIfSubmitted, submitRegistration } from '../utils/cloudDb';
import { buildGeneralWhatsAppUrl } from '../utils/subscriptionUtils';

export default function RegistrationForm({
  source = 'hero_form',
  lang = 'ar',
  onSubmitted,
}) {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    goal: 'muscle',
    preferred_time: lang === 'ar' ? 'مساءً (6 م – 10 م)' : 'Evening (6 PM – 10 PM)',
    consent: true,
    website: '', // honeypot
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const isAr = lang === 'ar';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const digits = form.phone.replace(/[^\d]/g, '');
    if (!/^(01[0125]\d{8}|201[0125]\d{8})$/.test(digits)) {
      setError(
        isAr
          ? 'يرجى إدخال رقم موبايل مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015 (11 رقم).'
          : 'Please enter a valid Egyptian mobile number (010/011/012/015).'
      );
      return;
    }
    if (!form.consent) {
      setError(isAr ? 'يرجى الموافقة على سياسة الخصوصية.' : 'Please accept the privacy notice.');
      return;
    }

    setSubmitting(true);
    const res = await submitRegistration({ ...form, source });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || (isAr ? 'حدث خطأ، حاول مرة أخرى.' : 'Submission failed.'));
      return;
    }

    setResult(res);
    onSubmitted?.(res);
  };

  if (result) {
    const msg = isAr
      ? `أهلاً نادي ألفا، أنا ${form.full_name} (${form.phone}) وسجلت للحصول على حصة تجريبية.`
      : `Hello Alpha Club, I am ${form.full_name} (${form.phone}) and I registered for a trial.`;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p style={{ color: 'var(--success)', fontWeight: 700, fontSize: 16 }}>
          {result.duplicate
            ? isAr
              ? 'تم تحديث بيانات تسجيلك بنجاح! سيتواصل معك كابتن النادي قريبًا.'
              : 'Your registration was updated! Our coach will reach out shortly.'
            : isAr
            ? 'تم استلام تسجيلك بنجاح! أهلاً بك في نادي ألفا.'
            : 'Registration received! Welcome to Alpha Club.'}
        </p>
        <a
          href={buildGeneralWhatsAppUrl(msg)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => logWhatsAppClickIfSubmitted()}
          className="btn btn-primary"
        >
          <MessageCircle size={17} />
          <span>{isAr ? 'تأكيد الموعد عبر واتساب' : 'Confirm on WhatsApp'}</span>
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* Honeypot field */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={form.website}
        onChange={(e) => setForm({ ...form, website: e.target.value })}
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', height: 0, width: 0 }}
      />

      <div className="form-field">
        <label className="form-label" htmlFor={`reg-name-${source}`}>
          {isAr ? 'الاسم بالكامل' : 'Full Name'}
        </label>
        <input
          id={`reg-name-${source}`}
          required
          className="form-input"
          placeholder={isAr ? 'مثال: أحمد محمد' : 'e.g. Ahmed Mohamed'}
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
        />
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor={`reg-phone-${source}`}>
          {isAr ? 'رقم الموبايل المصري' : 'Egyptian Mobile Number'}
        </label>
        <input
          id={`reg-phone-${source}`}
          type="tel"
          required
          className="form-input"
          placeholder="01012345678"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
      </div>

      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-field">
          <label className="form-label" htmlFor={`reg-goal-${source}`}>
            {isAr ? 'هدفك الأساسي' : 'Primary Goal'}
          </label>
          <select
            id={`reg-goal-${source}`}
            className="form-select"
            value={form.goal}
            onChange={(e) => setForm({ ...form, goal: e.target.value })}
          >
            {GOAL_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>
                {isAr ? g.labelAr : g.labelEn}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor={`reg-time-${source}`}>
            {isAr ? 'الوقت المفضل' : 'Preferred Time'}
          </label>
          <select
            id={`reg-time-${source}`}
            className="form-select"
            value={form.preferred_time}
            onChange={(e) => setForm({ ...form, preferred_time: e.target.value })}
          >
            <option value={isAr ? 'صباحًا (6 ص – 12 ظ)' : 'Morning (6 AM – 12 PM)'}>
              {isAr ? 'صباحًا (6 ص – 12 ظ)' : 'Morning (6 AM – 12 PM)'}
            </option>
            <option value={isAr ? 'عصرًا (12 ظ – 6 م)' : 'Afternoon (12 PM – 6 PM)'}>
              {isAr ? 'عصرًا (12 ظ – 6 م)' : 'Afternoon (12 PM – 6 PM)'}
            </option>
            <option value={isAr ? 'مساءً (6 م – 12 م)' : 'Evening (6 PM – 12 AM)'}>
              {isAr ? 'مساءً (6 م – 12 م)' : 'Evening (6 PM – 12 AM)'}
            </option>
          </select>
        </div>
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          fontSize: 13,
          color: 'var(--text-muted)',
          marginBottom: 14,
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(e) => setForm({ ...form, consent: e.target.checked })}
          style={{ marginTop: 4, minWidth: 16, minHeight: 16 }}
        />
        <span>
          {isAr
            ? 'أوافق على حفظ اسمي ورقمي للتواصل بخصوص الحصة التجريبية والاشتراك في نادي ألفا فقط.'
            : 'I agree to share my name and phone solely for trial booking and Alpha Club membership contact.'}
        </span>
      </label>

      {error && (
        <p style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 12 }}>{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-primary"
        style={{ width: '100%' }}
      >
        {submitting
          ? isAr
            ? 'جاري التسجيل...'
            : 'Submitting...'
          : isAr
          ? 'احجز حصتك التجريبية مجانًا'
          : 'Book Free Trial'}
      </button>
    </form>
  );
}
