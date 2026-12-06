export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysISO(fromStr, toStr) {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function computeSubscriptionState(member, refDate = todayISO()) {
  if (member.isFrozen) {
    const remainingAtFreeze = Math.max(
      0,
      diffDaysISO(member.frozenAt || refDate, member.endDate)
    );
    return {
      status: 'frozen',
      label: 'FROZEN',
      daysRemaining: remainingAtFreeze,
      isExpiringSoon: false,
    };
  }

  const daysRemaining = diffDaysISO(refDate, member.endDate);

  if (daysRemaining < 0) {
    return {
      status: 'expired',
      label: 'EXPIRED',
      daysRemaining,
      isExpiringSoon: false,
    };
  }

  if (daysRemaining <= 3) {
    return {
      status: 'expiring_soon',
      label: daysRemaining === 0 ? 'EXPIRES TODAY' : `EXPIRES IN ${daysRemaining}D`,
      daysRemaining,
      isExpiringSoon: true,
    };
  }

  return {
    status: 'active',
    label: 'ACTIVE',
    daysRemaining,
    isExpiringSoon: false,
  };
}

export function buildQrToken(member) {
  return `ALPHA|${member.id}|${member.startDate}|${member.endDate}`;
}

export function parseQrToken(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('ALPHA|')) {
    const parts = trimmed.split('|');
    return parts[1] || null;
  }
  return trimmed;
}

import { GYM_CONFIG } from '../data/alphaData';

export const ADMIN_WHATSAPP_NUMBER = GYM_CONFIG.phoneRaw;

export function buildMembershipWhatsAppUrl(plan, lang = 'ar') {
  const planName = lang === 'ar' ? plan.nameAr || plan.name : plan.nameEn || plan.name;
  const message =
    lang === 'ar'
      ? `أهلاً كابتن، أرغب في الاشتراك في ${GYM_CONFIG.brandAr} (${GYM_CONFIG.addressAr})\nالباقة المطلوبة: ${planName}\nالسعر: ${plan.price} جنيه\nيرجى تأكيد الاشتراك.`
      : `Hello, I want to subscribe to ${GYM_CONFIG.brandEn} (${GYM_CONFIG.addressEn})\nPlan: ${planName}\nPrice: ${plan.price} EGP`;
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppUrl(customText) {
  const msg =
    customText ||
    'أهلاً نادي Alpha (محلة زياد - مركز سمنود)، أرغب في الاستفسار عن الاشتراكات المتاحة 💪';
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsAppAlertUrl(member, daysRemaining) {
  const digits = (member.phone || '').replace(/[^\d]/g, '');
  const intlPhone = digits.startsWith('0') ? `2${digits}` : digits;
  const whenText =
    daysRemaining === 0
      ? 'اليوم'
      : daysRemaining === 1
      ? 'غداً (خلال يوم واحد)'
      : `خلال ${daysRemaining} أيام`;
  const message = `أهلاً ${member.name} 💪\nنود تذكيرك بأن اشتراكك في نادي Alpha (محلة زياد - مركز سمنود) في باقة ${member.plan} سينتهي ${whenText} بتاريخ ${member.endDate}.\nيرجى التجديد للاستمرار في التمرين بدون توقف.`;
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
}

export function createSeedMembers() {
  const today = todayISO();
  const branchName = 'ALPHA — محلة زياد (مركز سمنود)';
  return [
    {
      id: 'ALP-1001',
      name: 'Karim El-Masry',
      phone: '+20 100 412 8890',
      email: 'karim.masry@example.com',
      branch: branchName,
      plan: 'ALPHA PRO VIP (400 EGP)',
      price: 400,
      totalPaid: 400,
      startDate: addDaysISO(today, -8),
      endDate: addDaysISO(today, 22),
      isFrozen: false,
      frozenAt: null,
      totalFrozenDays: 0,
    },
    {
      id: 'ALP-1002',
      name: 'Ahmed Samir',
      phone: '+20 102 773 1904',
      email: 'ahmed.samir@example.com',
      branch: branchName,
      plan: 'ALPHA PLUS (300 EGP)',
      price: 300,
      totalPaid: 300,
      startDate: addDaysISO(today, -28),
      endDate: addDaysISO(today, 2),
      isFrozen: false,
      frozenAt: null,
      totalFrozenDays: 0,
    },
    {
      id: 'ALP-1003',
      name: 'Omar Abdelrahman',
      phone: '+20 111 550 3210',
      email: 'omar.abdelrahman@example.com',
      branch: branchName,
      plan: 'ALPHA BASIC (200 EGP)',
      price: 200,
      totalPaid: 200,
      startDate: addDaysISO(today, -29),
      endDate: addDaysISO(today, 1),
      isFrozen: false,
      frozenAt: null,
      totalFrozenDays: 0,
    },
    {
      id: 'ALP-1004',
      name: 'Mahmoud Adel',
      phone: '+20 122 908 4412',
      email: 'mahmoud.adel@example.com',
      branch: branchName,
      plan: 'ALPHA PLUS (300 EGP)',
      price: 300,
      totalPaid: 300,
      startDate: addDaysISO(today, -16),
      endDate: addDaysISO(today, 14),
      isFrozen: true,
      frozenAt: addDaysISO(today, -4),
      totalFrozenDays: 0,
    },
    {
      id: 'ALP-1005',
      name: 'Youssef Mansour',
      phone: '+20 155 340 7781',
      email: 'youssef.mansour@example.com',
      branch: branchName,
      plan: 'ALPHA BASIC (200 EGP)',
      price: 200,
      totalPaid: 200,
      startDate: addDaysISO(today, -33),
      endDate: addDaysISO(today, -3),
      isFrozen: false,
      frozenAt: null,
      totalFrozenDays: 0,
    },
  ];
}
