import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Camera,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Home,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  Moon,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Sun,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import AlphaLogo from './AlphaLogo';
import AdminRegistrantsTab from './AdminRegistrantsTab';
import AdminVideosTab from './AdminVideosTab';
import AdminTodayTab from './AdminTodayTab';
import AdminScanView from './AdminScanView';
import AdminMemberProfileModal from './AdminMemberProfileModal';
import AdminRemindersReferralsTab from './AdminRemindersReferralsTab';
import AdminPaymentsFunnelTab from './AdminPaymentsFunnelTab';
import AdminSettingsAuditTab from './AdminSettingsAuditTab';
import { GOAL_OPTIONS, GYM_CONFIG, MEMBERSHIPS, SOURCE_OPTIONS } from '../data/alphaData';
import {
  addDaysISO,
  buildQrToken,
  buildWhatsAppAlertUrl,
  computeSubscriptionState,
  createSeedMembers,
  diffDaysISO,
  parseQrToken,
  todayISO,
} from '../utils/subscriptionUtils';
import {
  checkAdminSession,
  checkApiHealth,
  convertAdminRegistration,
  deleteMemberApi,
  fetchAdminOffers,
  fetchAdminStats,
  fetchLogsFromCloud,
  fetchMembersFromCloud,
  fetchSignupsFromCloud,
  freezeMemberApi,
  getAdminRole,
  getSavedSignups,
  loginAdmin,
  logoutAdmin,
  saveAdminOffers,
  saveLogToCloud,
  searchAdminGlobal,
  syncMembersToCloud,
  undoAdminAction,
} from '../utils/cloudDb';

const STORAGE_MEMBERS_KEY = 'alpha_gym_members_v3';
const STORAGE_LOGS_KEY = 'alpha_gym_gate_logs_v1';

function QrPassModal({ member, onClose, onTestInScanner }) {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const token = member ? buildQrToken(member) : '';
  const state = member ? computeSubscriptionState(member) : null;

  useEffect(() => {
    if (!member) return;
    QRCode.toDataURL(token, {
      width: 240,
      margin: 2,
      color: { dark: '#12151d', light: '#f8f9fc' },
    })
      .then((url) => setQrUrl(url))
      .catch(() => setQrUrl(''));
  }, [member, token]);

  if (!member) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: 420, textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="icon-toggle-btn"
          onClick={onClose}
          aria-label="Close QR modal"
          style={{ position: 'absolute', top: 14, insetInlineEnd: 14, minWidth: 40, minHeight: 40 }}
        >
          <X size={18} />
        </button>

        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
          بطاقة دخول النادي · 1 شهر
        </div>
        <h3 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: 4 }}>{member.name}</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
          {member.id} · {member.branch}
        </p>

        <div
          style={{
            display: 'inline-block',
            padding: 10,
            borderRadius: 'var(--radius-md)',
            background: '#f8f9fc',
            border: '2px solid var(--border)',
            marginBottom: 16,
          }}
        >
          {qrUrl ? (
            <img src={qrUrl} alt={`QR Code for ${member.name}`} width={210} height={210} />
          ) : (
            <div style={{ width: 210, height: 210, display: 'grid', placeItems: 'center' }}>
              Generating QR...
            </div>
          )}
        </div>

        <div
          style={{
            background: 'var(--surface-2)',
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: 16,
            fontSize: 13,
            textAlign: 'start',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--text-muted)' }}>تاريخ البدء:</span>
            <span>{member.startDate}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--text-muted)' }}>ساري حتى:</span>
            <strong>{member.endDate}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>الحالة:</span>
            <strong>{state.label}</strong>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
          <button type="button" onClick={handleCopy} className="btn btn-outline btn-sm">
            <Copy size={15} /> {copied ? 'تم النسخ' : 'نسخ التوكن'}
          </button>
          {qrUrl && (
            <a href={qrUrl} download={`${member.id}-alpha-qr.png`} className="btn btn-surface btn-sm">
              <Download size={15} /> حفظ PNG
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => onTestInScanner(token)}
          className="btn btn-primary"
          style={{ width: '100%' }}
        >
          <ScanLine size={16} /> تجربة في قارئ البوابة
        </button>
      </div>
    </div>
  );
}

export default function AdminDashboard({
  offers = [],
  onUpdateOffers,
  theme = 'dark',
  onToggleTheme,
}) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);
  const [userRole, setUserRole] = useState(() => getAdminRole());
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [members, setMembers] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MEMBERS_KEY);
      return saved ? JSON.parse(saved) : createSeedMembers();
    } catch {
      return createSeedMembers();
    }
  });

  const [gateLogs, setGateLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOGS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'scan') {
      return 'gate';
    }
    return 'today';
  });
  const [scanFullscreen, setScanFullscreen] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'scan'
  );
  const [profileMemberId, setProfileMemberId] = useState(null);
  const [undoToast, setUndoToast] = useState(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState(null);
  const globalSearchRef = useRef(null);
  const isOwner = userRole === 'owner';
  const [waSentIds, setWaSentIds] = useState([]);
  const [cloudSignups, setCloudSignups] = useState(() => getSavedSignups());
  const [regStats, setRegStats] = useState(null);
  const [newRegCount, setNewRegCount] = useState(0);
  const [convertingRegId, setConvertingRegId] = useState(null);
  const cloudHydratedRef = useRef(false);

  const [newOfferBadge, setNewOfferBadge] = useState('عرض خاص');
  const [newOfferText, setNewOfferText] = useState('');
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [editingOfferBadge, setEditingOfferBadge] = useState('');
  const [editingOfferText, setEditingOfferText] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [qrMember, setQrMember] = useState(null);

  const [newMember, setNewMember] = useState({
    name: '',
    phone: '',
    email: '',
    branch: GYM_CONFIG.addressAr,
    plan: `${MEMBERSHIPS[0].nameAr} (${MEMBERSHIPS[0].price} EGP)`,
    startDate: todayISO(),
  });

  const [_lastScanResult, setLastScanResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [_cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanHandlerRef = useRef(null);
  const onUpdateOffersRef = useRef(onUpdateOffers);
  useEffect(() => {
    onUpdateOffersRef.current = onUpdateOffers;
  }, [onUpdateOffers]);

  useEffect(() => {
    let cancelled = false;
    async function initAuthAndHealth() {
      const [healthy, sessionInfo] = await Promise.all([checkApiHealth(), checkAdminSession()]);
      if (cancelled) return;
      setApiOnline(healthy);
      setIsUnlocked(Boolean(sessionInfo?.authenticated));
      if (sessionInfo?.role) setUserRole(sessionInfo.role);
      setCheckingSession(false);
    }
    initAuthAndHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    async function hydrateFromCloud() {
      const [remoteMembers, remoteSignups, remoteLogs, remoteStats, remoteOffers] = await Promise.all([
        fetchMembersFromCloud(),
        fetchSignupsFromCloud(),
        fetchLogsFromCloud(),
        fetchAdminStats(),
        fetchAdminOffers(),
      ]);
      if (cancelled) return;
      if (remoteMembers) {
        setMembers(remoteMembers);
      } else {
        setMembers((curr) => {
          syncMembersToCloud(curr);
          return curr;
        });
      }
      if (remoteSignups) setCloudSignups(remoteSignups);
      if (remoteLogs && remoteLogs.length > 0) setGateLogs(remoteLogs);
      if (remoteStats?.registrations) {
        setRegStats(remoteStats.registrations);
        setNewRegCount(remoteStats.registrations.newCount || 0);
      }
      if (remoteOffers && onUpdateOffersRef.current) {
        onUpdateOffersRef.current(remoteOffers);
      }
      cloudHydratedRef.current = true;
    }
    hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [isUnlocked]);

  useEffect(() => {
    localStorage.setItem(STORAGE_MEMBERS_KEY, JSON.stringify(members));
    if (cloudHydratedRef.current) {
      syncMembersToCloud(members);
    }
  }, [members]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(gateLogs));
  }, [gateLogs]);

  useEffect(() => {
    if (!cameraActive || activeTab !== 'gate') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let rafId = null;

    async function startCamera() {
      setCameraError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if ('BarcodeDetector' in window) {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          const scanLoop = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                scanHandlerRef.current?.(codes[0].rawValue);
                setCameraActive(false);
                return;
              }
            } catch {
              // Ignore frame decode error
            }
            rafId = requestAnimationFrame(scanLoop);
          };
          rafId = requestAnimationFrame(scanLoop);
        } else {
          setCameraError('الكاميرا تعمل. يرجى استخدام حقل إدخال الكود بالأسفل.');
        }
      } catch {
        setCameraError('تعذر تشغيل الكاميرا. يمكنك استخدام حقل الكود أو أزرار المحاكاة.');
        setCameraActive(false);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraActive, activeTab]);

  const enrichedMembers = members.map((m) => ({
    ...m,
    subState: computeSubscriptionState(m),
  }));

  const expiringSoonMembers = enrichedMembers.filter((m) => m.subState.isExpiringSoon);
  const activeCount = enrichedMembers.filter(
    (m) => m.subState.status === 'active' || m.subState.status === 'expiring_soon'
  ).length;
  const frozenCount = enrichedMembers.filter((m) => m.subState.status === 'frozen').length;
  const expiredCount = enrichedMembers.filter((m) => m.subState.status === 'expired').length;
  const totalIncome = enrichedMembers.reduce(
    (sum, m) => sum + (m.totalPaid ?? m.price ?? 200),
    0
  );

  const planBreakdown = MEMBERSHIPS.map((plan) => {
    const planMembers = enrichedMembers.filter(
      (m) => m.plan.includes(plan.nameEn) || m.plan.includes(plan.nameAr) || Number(m.price) === plan.price
    );
    const revenue = planMembers.reduce((sum, m) => sum + (m.totalPaid ?? m.price ?? plan.price), 0);
    return {
      ...plan,
      count: planMembers.length,
      revenue,
    };
  });

  const markWaSent = (id) => {
    setWaSentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const filteredMembers = enrichedMembers.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q);
    const matchesFilter = statusFilter === 'all' || m.subState.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const handleAddMember = async (e) => {
    e.preventDefault();
    const nextNum = 1001 + members.length + Math.floor(Math.random() * 50);
    const start = newMember.startDate || todayISO();
    const end = addDaysISO(start, 30);
    const matchedPlan = MEMBERSHIPS.find(
      (p) => newMember.plan.includes(p.nameAr) || newMember.plan.includes(String(p.price))
    );
    const planPrice = matchedPlan ? matchedPlan.price : 200;

    let created = {
      id: `ALP-${nextNum}`,
      name: newMember.name.trim(),
      phone: newMember.phone.trim(),
      email: newMember.email.trim(),
      branch: newMember.branch,
      plan: newMember.plan,
      price: planPrice,
      totalPaid: planPrice,
      startDate: start,
      endDate: end,
      isFrozen: false,
      frozenAt: null,
      totalFrozenDays: 0,
    };

    if (convertingRegId) {
      const conv = await convertAdminRegistration(convertingRegId, {
        memberId: created.id,
        name: created.name,
        phone: created.phone,
        branch: created.branch,
        plan: created.plan,
        price: created.price,
        startDate: created.startDate,
        endDate: created.endDate,
      });
      if (conv?.member) {
        created = conv.member;
      }
      setConvertingRegId(null);
      const st = await fetchAdminStats();
      if (st?.registrations) {
        setRegStats(st.registrations);
        setNewRegCount(st.registrations.newCount || 0);
      }
    }

    setMembers((prev) => [created, ...prev]);
    setShowAddModal(false);
    setNewMember({
      name: '',
      phone: '',
      email: '',
      branch: GYM_CONFIG.addressAr,
      plan: `${MEMBERSHIPS[0].nameAr} (${MEMBERSHIPS[0].price} EGP)`,
      startDate: todayISO(),
    });
  };

  const handleRenewMember = (id) => {
    const today = todayISO();
    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const baseDate = m.endDate > today && !m.isFrozen ? m.endDate : today;
        const memberPrice = m.price || 200;
        return {
          ...m,
          startDate: m.endDate < today ? today : m.startDate,
          endDate: addDaysISO(baseDate, 30),
          totalPaid: (m.totalPaid || memberPrice) + memberPrice,
          isFrozen: false,
          frozenAt: null,
        };
      })
    );
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        globalSearchRef.current?.focus();
      }
      if (e.key === 'Escape') setGlobalResults(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const q = globalQuery.trim();
    if (!q) return;
    const timer = setTimeout(async () => {
      const res = await searchAdminGlobal(q);
      if (res.ok) setGlobalResults(res);
    }, 200);
    return () => clearTimeout(timer);
  }, [globalQuery]);

  const showUndo = (undoId, label) => {
    if (!undoId) return;
    setUndoToast({ undoId, label });
    setTimeout(() => {
      setUndoToast((cur) => (cur?.undoId === undoId ? null : cur));
    }, 30000);
  };

  const handleUndoAction = async () => {
    if (!undoToast?.undoId) return;
    const res = await undoAdminAction(undoToast.undoId);
    setUndoToast(null);
    if (res.ok) {
      const remoteMembers = await fetchMembersFromCloud();
      if (remoteMembers) setMembers(remoteMembers);
    }
  };

  const handleToggleFreeze = async (id) => {
    const res = await freezeMemberApi(id);
    if (res.ok && res.member) {
      setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...res.member } : m)));
      showUndo(res.undoId, res.member.isFrozen ? 'تم تجميد الاشتراك' : 'تم فك التجميد');
      return;
    }
    const today = todayISO();
    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        if (!m.isFrozen) return { ...m, isFrozen: true, frozenAt: today };
        const pausedDays = Math.max(0, diffDaysISO(m.frozenAt || today, today));
        return {
          ...m,
          isFrozen: false,
          frozenAt: null,
          endDate: addDaysISO(m.endDate, pausedDays),
          totalFrozenDays: (m.totalFrozenDays || 0) + pausedDays,
        };
      })
    );
  };

  const handleDeleteMember = async (id) => {
    if (!isOwner) return;
    if (!window.confirm('هل أنت متأكد من حذف هذا العضو؟ يمكنك التراجع خلال 30 ثانية.')) return;
    const res = await deleteMemberApi(id);
    setMembers((prev) => prev.filter((m) => m.id !== id));
    if (qrMember?.id === id) setQrMember(null);
    if (res.ok) showUndo(res.undoId, 'تم حذف العضو');
  };

  const handleResetDemo = () => {
    setMembers(createSeedMembers());
    setGateLogs([]);
    setLastScanResult(null);
  };

  const appendGateLog = (entry) => {
    setGateLogs((prev) => [entry, ...prev.slice(0, 29)]);
    saveLogToCloud(entry);
  };

  const handleScanToken = (rawToken) => {
    const memberId = parseQrToken(rawToken);
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const found = members.find((m) => m.id.toLowerCase() === (memberId || '').toLowerCase());

    if (!found) {
      setLastScanResult({
        granted: false,
        status: 'invalid',
        title: 'دخول مرفوض — كود غير صالح',
        reason: `الكود غير مسجل: "${rawToken}"`,
        member: null,
        timestamp,
      });
      appendGateLog({
        id: Date.now(),
        time: timestamp,
        memberName: 'Unknown Pass',
        memberId: rawToken || '—',
        branch: GYM_CONFIG.addressAr,
        granted: false,
        reason: 'Invalid QR code',
      });
      return;
    }

    const state = computeSubscriptionState(found);

    if (state.status === 'frozen') {
      setLastScanResult({
        granted: false,
        status: 'frozen',
        title: 'دخول مرفوض — الاشتراك مجمد',
        reason: `مجمد منذ ${found.frozenAt}. قم باستكمال الاشتراك للسماح بالدخول.`,
        member: found,
        subState: state,
        timestamp,
      });
      appendGateLog({
        id: Date.now(),
        time: timestamp,
        memberName: found.name,
        memberId: found.id,
        branch: found.branch,
        granted: false,
        reason: 'Frozen',
      });
      return;
    }

    if (state.status === 'expired') {
      setLastScanResult({
        granted: false,
        status: 'expired',
        title: 'دخول مرفوض — الاشتراك منتهي',
        reason: `انتهى في ${found.endDate}. يرجى التجديد.`,
        member: found,
        subState: state,
        timestamp,
      });
      appendGateLog({
        id: Date.now(),
        time: timestamp,
        memberName: found.name,
        memberId: found.id,
        branch: found.branch,
        granted: false,
        reason: `Expired (${found.endDate})`,
      });
      return;
    }

    setLastScanResult({
      granted: true,
      status: state.status,
      title: 'تم السماح بالدخول — أهلاً بك في ألفا',
      reason: state.isExpiringSoon
        ? `تنبيه: ينتهي الاشتراك خلال ${state.daysRemaining} يوم (${found.endDate}).`
        : `متبقي ${state.daysRemaining} يوم (ساري حتى ${found.endDate}).`,
      member: found,
      subState: state,
      timestamp,
    });
    appendGateLog({
      id: Date.now(),
      time: timestamp,
      memberName: found.name,
      memberId: found.id,
      branch: found.branch,
      granted: true,
      reason: state.isExpiringSoon ? `Expiring in ${state.daysRemaining}d` : 'Valid pass',
    });
  };

  useEffect(() => {
    scanHandlerRef.current = handleScanToken;
  });

  const getStatusClass = (status) => {
    switch (status) {
      case 'expiring_soon':
        return 'status-pill status-pill--expiring';
      case 'frozen':
        return 'status-pill status-pill--frozen';
      case 'expired':
        return 'status-pill status-pill--expired';
      default:
        return 'status-pill status-pill--active';
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    setSubmittingLogin(true);
    setPasswordError('');
    const res = await loginAdmin(passwordInput.trim(), usernameInput.trim());
    setSubmittingLogin(false);
    if (res.ok) {
      setIsUnlocked(true);
      if (res.role) setUserRole(res.role);
      setPasswordInput('');
    } else if (res.status === 429) {
      setPasswordError('تم تجاوز عدد المحاولات. يرجى الانتظار 15 دقيقة.');
    } else if (res.status === 503) {
      setPasswordError('أسرار الدخول غير مهيأة على الخادم (wrangler secret put).');
    } else {
      setPasswordError('كلمة المرور غير صحيحة.');
    }
  };

  const handleLogout = async () => {
    setCameraActive(false);
    await logoutAdmin();
    setIsUnlocked(false);
  };

  if (checkingSession) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center' }}>
        <p style={{ color: 'var(--text-muted)' }}>جاري التحقق من الجلسة...</p>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center', padding: 20 }}>
        <div className="card" style={{ maxWidth: 420, width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlphaLogo size={38} alt="Alpha Club" />
              <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>دخول الإدارة</h1>
            </div>
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>

          <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
            أدخل كلمة مرور الإدارة للوصول إلى الاشتراكات، التحليلات، وبوابة الـ QR.
          </p>

          <form onSubmit={handleUnlock}>
            <div className="form-field">
              <label className="form-label" htmlFor="admin-username">
                اسم المستخدم (اختياري للمالك)
              </label>
              <input
                id="admin-username"
                className="form-input"
                placeholder="owner أو اسم موظف الاستقبال"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
              />
            </div>
            <div className="form-field" style={{ position: 'relative' }}>
              <label className="form-label" htmlFor="admin-password">
                كلمة المرور
              </label>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoFocus
                className="form-input"
                style={{ paddingInlineEnd: 46 }}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  insetInlineEnd: 10,
                  bottom: 10,
                  color: 'var(--text-muted)',
                  minWidth: 28,
                  minHeight: 28,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {passwordError && (
              <p style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 12 }}>
                {passwordError}
              </p>
            )}
            <button
              type="submit"
              disabled={submittingLogin}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              <Lock size={16} />
              <span>{submittingLogin ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="container admin-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlphaLogo size={36} alt="Alpha Club Admin" />
            <span style={{ fontWeight: 700, fontSize: 15 }}>إدارة نادي ألفا</span>
            <span
              className="status-dot"
              title={apiOnline ? 'Online' : 'Offline'}
              aria-label={apiOnline ? 'Online' : 'Offline'}
              style={{ background: apiOnline ? 'var(--success)' : 'var(--text-muted)' }}
            />
          </div>

          <div className="admin-global-search">
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                ref={globalSearchRef}
                className="form-input"
                style={{ paddingInlineStart: 34, paddingBlock: 7, fontSize: 13.5 }}
                placeholder="بحث سريع (/) اسم، موبايل، كود..."
                value={globalQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalQuery(val);
                  if (!val.trim()) setGlobalResults(null);
                }}
              />
            </div>
            {globalResults && (
              <div className="admin-search-dropdown">
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>الأعضاء ({globalResults.members?.length || 0})</div>
                {(globalResults.members || []).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    style={{ width: '100%', textAlign: 'start', padding: '6px 8px', borderRadius: 6, display: 'flex', justifyContent: 'space-between', fontSize: 13 }}
                    onClick={() => {
                      setProfileMemberId(m.id);
                      setGlobalResults(null);
                      setGlobalQuery('');
                    }}
                  >
                    <span><strong>{m.name}</strong> ({m.id})</span>
                    <span style={{ color: 'var(--text-muted)' }}>{m.endDate}</span>
                  </button>
                ))}
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, marginBottom: 4 }}>المسجلون ({globalResults.registrations?.length || 0})</div>
                {(globalResults.registrations || []).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    style={{ width: '100%', textAlign: 'start', padding: '6px 8px', borderRadius: 6, display: 'flex', justifyContent: 'space-between', fontSize: 13 }}
                    onClick={() => {
                      setActiveTab('registrants');
                      setGlobalResults(null);
                      setGlobalQuery('');
                    }}
                  >
                    <span><strong>{r.fullName}</strong></span>
                    <span dir="ltr" style={{ color: 'var(--text-muted)' }}>{r.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <nav className="admin-tabs" aria-label="Admin sections">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`btn btn-sm ${activeTab === 'today' ? 'btn-primary' : 'btn-outline'}`}
            >
              <Home size={15} /> اليوم
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`btn btn-sm ${activeTab === 'members' ? 'btn-primary' : 'btn-outline'}`}
            >
              <UserPlus size={15} /> الأعضاء
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('registrants')}
              className={`btn btn-sm ${activeTab === 'registrants' ? 'btn-primary' : 'btn-outline'}`}
            >
              <Users size={15} /> المسجلون
              {newRegCount > 0 && (
                <span
                  style={{
                    background: activeTab === 'registrants' ? 'var(--bg)' : 'var(--accent)',
                    color: activeTab === 'registrants' ? 'var(--text)' : 'var(--on-accent)',
                    borderRadius: 999,
                    padding: '1px 7px',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {newRegCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gate')}
              className={`btn btn-sm ${activeTab === 'gate' ? 'btn-primary' : 'btn-outline'}`}
            >
              <ScanLine size={15} /> بوابة QR
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className={`btn btn-sm ${activeTab === 'reminders' ? 'btn-primary' : 'btn-outline'}`}
            >
              <Bell size={15} /> التذكيرات والإحالات
            </button>
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className={`btn btn-sm ${activeTab === 'payments' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <CreditCard size={15} /> المدفوعات والقمع
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className={`btn btn-sm ${activeTab === 'analytics' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <BarChart3 size={15} /> التحليلات
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('videos')}
                  className={`btn btn-sm ${activeTab === 'videos' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Video size={15} /> الفيديوهات
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('offers')}
                  className={`btn btn-sm ${activeTab === 'offers' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Megaphone size={15} /> العروض
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`btn btn-sm ${activeTab === 'settings' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <Settings size={15} /> الإعدادات
                </button>
              </>
            )}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" onClick={handleLogout} className="btn btn-outline btn-sm">
              <LogOut size={15} /> خروج
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingBlock: 28 }}>
        {/* KPI Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 14,
            marginBottom: 24,
          }}
        >
          {isOwner && (
            <div className="card" style={{ padding: 18 }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>إجمالي الدخل</span>
              <strong style={{ fontSize: '1.6rem', color: 'var(--text)' }}>
                {totalIncome.toLocaleString()} ج.م
              </strong>
            </div>
          )}
          <div className="card" style={{ padding: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>إجمالي الأعضاء</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--text)' }}>{members.length}</strong>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>الاشتراكات السارية</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--text)' }}>{activeCount}</strong>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>ينتهي خلال 3 أيام</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--text)' }}>
              {expiringSoonMembers.length}
            </strong>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>المسجلون</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--text)' }}>
              {regStats ? regStats.total : cloudSignups.length}
            </strong>
          </div>
        </div>

        {/* 3-Day Expiration Alert */}
        {expiringSoonMembers.length > 0 && (
          <div
            className="card"
            style={{
              borderColor: 'var(--warning)',
              marginBottom: 24,
              padding: 18,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: 'var(--warning)',
                fontWeight: 700,
                fontSize: 15,
              }}
            >
              <AlertTriangle size={18} />
              <span>تنبيه انتهاء الاشتراك خلال 3 أيام ({expiringSoonMembers.length})</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {expiringSoonMembers.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 14px',
                    background: 'var(--surface-2)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <div style={{ fontSize: 14 }}>
                    <strong>{m.name}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      ({m.id}) — ينتهي {m.endDate} (متبقي {m.subState.daysRemaining} يوم)
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <a
                      href={buildWhatsAppAlertUrl(m, m.subState.daysRemaining)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markWaSent(m.id)}
                      className="btn btn-outline btn-sm"
                    >
                      <MessageCircle size={14} />{' '}
                      {waSentIds.includes(m.id) ? 'تم الإرسال ✓' : 'تنبيه واتساب'}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRenewMember(m.id)}
                      className="btn btn-primary btn-sm"
                    >
                      <RefreshCw size={14} /> تجديد شهر
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 0: TODAY DASHBOARD */}
        {activeTab === 'today' && (
          <AdminTodayTab
            isOwner={isOwner}
            onNavigateTab={(tab, opts = {}) => {
              if (opts.filter) setStatusFilter(opts.filter);
              if (tab === 'scan') {
                setScanFullscreen(Boolean(opts.fullscreen));
                setActiveTab('gate');
              } else {
                setActiveTab(tab);
              }
            }}
            onQuickAddMember={() => {
              setActiveTab('members');
              setShowAddModal(true);
            }}
            onQuickAddRegistrant={() => setActiveTab('registrants')}
            onOpenMemberProfile={(id) => setProfileMemberId(id)}
          />
        )}

        {/* TAB 1: MEMBERS */}
        {activeTab === 'members' && (
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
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
                  placeholder="بحث بالاسم، الكود، أو الموبايل..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[
                  { id: 'all', label: 'الكل' },
                  { id: 'active', label: 'ساري' },
                  { id: 'expiring_soon', label: 'ينتهي ≤3د' },
                  { id: 'frozen', label: 'مجمد' },
                  { id: 'expired', label: 'منتهي' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`btn btn-sm ${statusFilter === f.id ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={15} /> إضافة عضو
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="btn btn-outline btn-sm"
                  aria-label="Reset demo data"
                  title="Reset demo data"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>العضو</th>
                    <th>الباقة والسعر</th>
                    <th>البدء ← الانتهاء</th>
                    <th>الحالة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{m.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {m.id} · {m.phone}
                        </div>
                        {m.registrationSource && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            مصدر التسجيل: {SOURCE_OPTIONS.find((s) => s.id === m.registrationSource)?.labelAr || m.registrationSource}
                            {m.registrationDate ? ` · ${String(m.registrationDate).slice(0, 10)}` : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--accent)' }}>
                          {m.price ?? 200} ج.م
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.plan}</div>
                      </td>
                      <td>
                        <div>
                          {m.startDate} ← <strong>{m.endDate}</strong>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {m.isFrozen
                            ? `مجمد منذ ${m.frozenAt} (${m.subState.daysRemaining} يوم محفوظ)`
                            : m.subState.daysRemaining >= 0
                            ? `متبقي ${m.subState.daysRemaining} يوم`
                            : `منتهي منذ ${Math.abs(m.subState.daysRemaining)} يوم`}
                        </div>
                      </td>
                      <td>
                        <span className={getStatusClass(m.subState.status)}>{m.subState.label}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => setQrMember(m)}
                            className="btn btn-surface btn-sm"
                          >
                            <QrCode size={14} /> QR
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFreeze(m.id)}
                            className="btn btn-outline btn-sm"
                          >
                            {m.isFrozen ? (
                              <>
                                <PlayCircle size={14} /> استكمال
                              </>
                            ) : (
                              <>
                                <PauseCircle size={14} /> تجميد
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setProfileMemberId(m.id)}
                            className="btn btn-outline btn-sm"
                          >
                            ملف
                          </button>
                          <button
                            type="button"
                            onClick={() => setProfileMemberId(m.id)}
                            className="btn btn-primary btn-sm"
                          >
                            <RefreshCw size={14} /> تجديد
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(m.id)}
                              className="btn btn-outline btn-sm"
                              aria-label={`Delete ${m.name}`}
                              style={{ color: 'var(--danger)' }}
                            >
                              <Trash2 size={14} /> حذف
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredMembers.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                        لا يوجد أعضاء مطابقون للبحث.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 1B: REGISTRANTS */}
        {activeTab === 'registrants' && (
          <AdminRegistrantsTab
            onNewCountChange={setNewRegCount}
            onViewMember={(memberId) => {
              setSearchQuery(memberId);
              setActiveTab('members');
            }}
            onConvertRequest={(reg) => {
              setConvertingRegId(reg.id);
              setNewMember({
                name: reg.fullName || '',
                phone: reg.phone || '',
                email: '',
                branch: GYM_CONFIG.addressAr,
                plan: `${MEMBERSHIPS[0].nameAr} (${MEMBERSHIPS[0].price} EGP)`,
                startDate: todayISO(),
              });
              setShowAddModal(true);
            }}
          />
        )}

        {/* TAB 2: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {regStats && (
              <div className="card">
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>تحليل المسجلين والتحويل</h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 12,
                  }}
                >
                  <div style={{ padding: 12, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>اليوم</div>
                    <strong style={{ fontSize: '1.35rem' }}>{regStats.today}</strong>
                  </div>
                  <div style={{ padding: 12, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>آخر 7 أيام</div>
                    <strong style={{ fontSize: '1.35rem' }}>{regStats.last7Days}</strong>
                  </div>
                  <div style={{ padding: 12, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>تم التواصل</div>
                    <strong style={{ fontSize: '1.35rem' }}>{regStats.contacted}</strong>
                  </div>
                  <div style={{ padding: 12, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>تم التحويل</div>
                    <strong style={{ fontSize: '1.35rem' }}>{regStats.converted}</strong>
                  </div>
                  <div style={{ padding: 12, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>نسبة التحويل</div>
                    <strong style={{ fontSize: '1.35rem', color: 'var(--accent-text)' }}>
                      {regStats.conversionRate}%
                    </strong>
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 16, marginTop: 8 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>المسجلون مقابل الأعضاء النشطين</div>
                    {[
                      { label: 'إجمالي المسجلين', val: regStats.total, color: 'var(--frozen)' },
                      { label: 'الأعضاء النشطون', val: activeCount, color: 'var(--success)' },
                    ].map((bar) => {
                      const maxVal = Math.max(1, regStats.total, activeCount);
                      return (
                        <div key={bar.label} style={{ marginBottom: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                            <span>{bar.label}</span>
                            <strong>{bar.val}</strong>
                          </div>
                          <div style={{ height: 8, background: 'var(--surface-2)', borderRadius: 999 }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${Math.round((bar.val / maxVal) * 100)}%`,
                                background: bar.color,
                                borderRadius: 999,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>حسب المصدر والهدف</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {(regStats.bySource || []).map((s) => (
                        <span key={s.source} className="hero-chip">
                          {SOURCE_OPTIONS.find((o) => o.id === s.source)?.labelAr || s.source}: {s.c}
                        </span>
                      ))}
                      {(regStats.byGoal || []).map((g) => (
                        <span key={g.goal} className="hero-chip">
                          {GOAL_OPTIONS.find((o) => o.id === g.goal)?.labelAr || g.goal}: {g.c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div className="grid-2">
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>توزيع الدخل حسب الباقة</h2>
                  <strong style={{ color: 'var(--accent)' }}>{totalIncome.toLocaleString()} ج.م</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {planBreakdown.map((item) => {
                    const pct = totalIncome > 0 ? Math.round((item.revenue / totalIncome) * 100) : 0;
                    return (
                      <div key={item.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                          <span>
                            {item.nameAr} ({item.price} ج.م) · {item.count} عضو
                          </span>
                          <strong>
                            {item.revenue.toLocaleString()} ج.م ({pct}%)
                          </strong>
                        </div>
                        <div style={{ height: 8, background: 'var(--surface-2)', borderRadius: 999 }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: 'var(--accent)',
                              borderRadius: 999,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>حالة الاشتراكات</h2>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <span className="status-pill status-pill--active">ساري</span>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>{activeCount}</div>
                  </div>
                  <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <span className="status-pill status-pill--expiring">ينتهي ≤ 3 أيام</span>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>
                      {expiringSoonMembers.length}
                    </div>
                  </div>
                  <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <span className="status-pill status-pill--frozen">مجمد</span>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>{frozenCount}</div>
                  </div>
                  <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)' }}>
                    <span className="status-pill status-pill--expired">منتهي</span>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: 6 }}>{expiredCount}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>العضو</th>
                    <th>الباقة</th>
                    <th>السعر الشهري</th>
                    <th>إجمالي المدفوع</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedMembers.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.name}</strong> ({m.id})
                      </td>
                      <td>{m.plan}</td>
                      <td>{m.price ?? 200} ج.م</td>
                      <td style={{ fontWeight: 700 }}>{(m.totalPaid ?? m.price ?? 200).toLocaleString()} ج.م</td>
                      <td>
                        <span className={getStatusClass(m.subState.status)}>{m.subState.label}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2B: VIDEOS */}
        {activeTab === 'videos' && <AdminVideosTab />}

        {/* TAB 3: OFFERS */}
        {activeTab === 'offers' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>إضافة عرض</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newOfferText.trim() || !onUpdateOffers) return;
                  const nextOffers = [
                    {
                      id: `offer-${Date.now()}`,
                      badge: newOfferBadge.trim() || 'عرض خاص',
                      text: newOfferText.trim(),
                      active: true,
                    },
                    ...offers,
                  ];
                  onUpdateOffers(nextOffers);
                  saveAdminOffers(nextOffers);
                  setNewOfferText('');
                }}
              >
                <div className="form-field">
                  <label className="form-label" htmlFor="offer-badge">
                    الوسم
                  </label>
                  <input
                    id="offer-badge"
                    className="form-input"
                    value={newOfferBadge}
                    onChange={(e) => setNewOfferBadge(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="offer-text">
                    نص العرض
                  </label>
                  <textarea
                    id="offer-text"
                    required
                    rows={3}
                    className="form-textarea"
                    value={newOfferText}
                    onChange={(e) => setNewOfferText(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Plus size={16} /> حفظ العرض
                </button>
              </form>
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>العروض المحفوظة ({offers.length})</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    style={{
                      background: 'var(--surface-2)',
                      padding: 14,
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {editingOfferId === offer.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <input
                          className="form-input"
                          value={editingOfferBadge}
                          onChange={(e) => setEditingOfferBadge(e.target.value)}
                        />
                        <textarea
                          rows={2}
                          className="form-textarea"
                          value={editingOfferText}
                          onChange={(e) => setEditingOfferText(e.target.value)}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              const nextOffers = offers.map((o) =>
                                o.id === offer.id
                                  ? { ...o, badge: editingOfferBadge, text: editingOfferText }
                                  : o
                              );
                              onUpdateOffers?.(nextOffers);
                              saveAdminOffers(nextOffers);
                              setEditingOfferId(null);
                            }}
                          >
                            حفظ
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingOfferId(null)}
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ marginBottom: 10 }}>
                          <span className="badge-accent" style={{ marginInlineEnd: 8 }}>
                            {offer.badge}
                          </span>
                          <span style={{ fontSize: 14 }}>{offer.text}</span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingOfferId(offer.id);
                              setEditingOfferBadge(offer.badge);
                              setEditingOfferText(offer.text);
                            }}
                          >
                            <Edit3 size={13} /> تعديل
                          </button>
                          <button
                            type="button"
                            className="btn btn-surface btn-sm"
                            onClick={() => {
                              const nextOffers = offers.map((o) =>
                                o.id === offer.id ? { ...o, active: !o.active } : o
                              );
                              onUpdateOffers?.(nextOffers);
                              saveAdminOffers(nextOffers);
                            }}
                          >
                            {offer.active ? 'إخفاء' : 'تفعيل'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => {
                              const nextOffers = offers.filter((o) => o.id !== offer.id);
                              onUpdateOffers?.(nextOffers);
                              saveAdminOffers(nextOffers);
                            }}
                          >
                            <Trash2 size={13} /> حذف
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reminders' && (
          <AdminRemindersReferralsTab onOpenMemberProfile={(id) => setProfileMemberId(id)} />
        )}

        {isOwner && activeTab === 'payments' && <AdminPaymentsFunnelTab />}

        {isOwner && activeTab === 'settings' && (
          <AdminSettingsAuditTab
            members={members}
            onImported={async () => {
              const remoteMembers = await fetchMembersFromCloud();
              if (remoteMembers) setMembers(remoteMembers);
            }}
          />
        )}

        {/* TAB 4: GATE ENTRY MONITOR */}
        {activeTab === 'gate' && (
          <AdminScanView
            initialFullscreen={scanFullscreen}
            gateLogs={gateLogs}
            onLogged={async () => {
              const remoteLogs = await fetchLogsFromCloud();
              if (remoteLogs) setGateLogs(remoteLogs);
            }}
          />
        )}
      </main>

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={() => setShowAddModal(false)}
              aria-label="Close modal"
              style={{ position: 'absolute', top: 14, insetInlineEnd: 14, minWidth: 40, minHeight: 40 }}
            >
              <X size={18} />
            </button>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 14 }}>إضافة اشتراك شهر</h3>
            <form onSubmit={handleAddMember}>
              <div className="form-field">
                <label className="form-label" htmlFor="add-name">
                  اسم العضو
                </label>
                <input
                  id="add-name"
                  required
                  className="form-input"
                  value={newMember.name}
                  onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="add-phone">
                  رقم الموبايل
                </label>
                <input
                  id="add-phone"
                  required
                  className="form-input"
                  value={newMember.phone}
                  onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="add-plan">
                  الباقة
                </label>
                <select
                  id="add-plan"
                  className="form-select"
                  value={newMember.plan}
                  onChange={(e) => setNewMember({ ...newMember, plan: e.target.value })}
                >
                  {MEMBERSHIPS.map((p) => (
                    <option key={p.id} value={`${p.nameAr} (${p.price} EGP)`}>
                      {p.nameAr} — {p.price} ج.م
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="add-start">
                  تاريخ البدء (ينتهي: {addDaysISO(newMember.startDate, 30)})
                </label>
                <input
                  id="add-start"
                  type="date"
                  required
                  className="form-input"
                  value={newMember.startDate}
                  onChange={(e) => setNewMember({ ...newMember, startDate: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                حفظ العضو وتوليد QR
              </button>
            </form>
          </div>
        </div>
      )}

      <QrPassModal
        member={qrMember}
        onClose={() => setQrMember(null)}
        onTestInScanner={(token) => {
          setQrMember(null);
          setActiveTab('gate');
          handleScanToken(token);
        }}
      />

      <AdminMemberProfileModal
        memberId={profileMemberId}
        isOwner={isOwner}
        onClose={() => setProfileMemberId(null)}
        onRenewed={(res) => {
          if (res.member) {
            setMembers((prev) => prev.map((m) => (m.id === res.member.id ? { ...m, ...res.member } : m)));
          }
          showUndo(res.undoId, 'تم تجديد الاشتراك');
        }}
      />

      {undoToast && (
        <div className="undo-toast" role="status">
          <span>{undoToast.label}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleUndoAction}>
            <RotateCcw size={14} /> تراجع (30ث)
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setUndoToast(null)} aria-label="إغلاق">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
