import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Megaphone,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { BRANCHES, MEMBERSHIPS } from '../data/alphaData';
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
  fetchLogsFromCloud,
  fetchMembersFromCloud,
  fetchSignupsFromCloud,
  getSavedSignups,
  isCloudDbConfigured,
  saveLogToCloud,
  syncMembersToCloud,
} from '../utils/cloudDb';

const STORAGE_MEMBERS_KEY = 'alpha_gym_members_v3';
const STORAGE_LOGS_KEY = 'alpha_gym_gate_logs_v1';
const ADMIN_AUTH_KEY = 'alpha_admin_unlocked_v1';
const ADMIN_PASSCODE = 'alpha2026';

function QrPassModal({ member, onClose, onTestInScanner }) {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const token = member ? buildQrToken(member) : '';
  const state = member ? computeSubscriptionState(member) : null;

  useEffect(() => {
    if (!member) return;
    QRCode.toDataURL(token, {
      width: 260,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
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
        style={{ maxWidth: 440, textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close QR modal">
          <X size={20} />
        </button>

        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.16em',
            color: '#38BDF8',
            marginBottom: 6,
          }}
        >
          ALPHA DIGITAL ACCESS PASS · 1 MONTH
        </div>
        <h3 className="font-heading" style={{ fontSize: 26, marginBottom: 4 }}>
          {member.name}
        </h3>
        <p style={{ fontSize: 13, color: '#9c9c9c', marginBottom: 18 }}>
          {member.id} · {member.branch}
        </p>

        <div
          style={{
            display: 'inline-block',
            padding: 12,
            background: '#2DD4BF',
            marginBottom: 16,
          }}
        >
          {qrUrl ? (
            <img src={qrUrl} alt={`QR Code for ${member.name}`} width={220} height={220} />
          ) : (
            <div style={{ width: 220, height: 220, display: 'grid', placeItems: 'center', color: '#000' }}>
              Generating QR...
            </div>
          )}
        </div>

        <div
          style={{
            background: '#1a1a1a',
            padding: '12px 14px',
            marginBottom: 16,
            fontSize: 13,
            textAlign: 'left',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: '#9c9c9c' }}>Start Date:</span>
            <span>{member.startDate}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: '#9c9c9c' }}>Valid Until:</span>
            <span style={{ color: '#38BDF8', fontWeight: 600 }}>{member.endDate}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#9c9c9c' }}>Status:</span>
            <span style={{ fontWeight: 700 }}>{state.label}</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
          <button type="button" onClick={handleCopy} className="btn-sharp btn-sharp--outline">
            <Copy size={15} /> {copied ? 'COPIED!' : 'COPY TOKEN'}
          </button>
          {qrUrl && (
            <a
              href={qrUrl}
              download={`${member.id}-alpha-qr.png`}
              className="btn-sharp btn-sharp--white"
            >
              <Download size={15} /> SAVE PNG
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => onTestInScanner(token)}
          className="btn-sharp btn-sharp--yellow"
          style={{ width: '100%' }}
        >
          <ScanLine size={16} /> TEST IN GATE MONITOR
        </button>
      </div>
    </div>
  );
}

export default function AdminDashboard({ offers = [], onUpdateOffers }) {
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(ADMIN_AUTH_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [newOfferBadge, setNewOfferBadge] = useState('🔥 عرض خاص');
  const [newOfferText, setNewOfferText] = useState('');
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [editingOfferBadge, setEditingOfferBadge] = useState('');
  const [editingOfferText, setEditingOfferText] = useState('');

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

  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'analytics' | 'gate'
  const [waSentIds, setWaSentIds] = useState([]);
  const [cloudSignups, setCloudSignups] = useState(() => getSavedSignups());
  const cloudHydratedRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [qrMember, setQrMember] = useState(null);

  // Add Member Form
  const [newMember, setNewMember] = useState({
    name: '',
    phone: '',
    email: '',
    branch: BRANCHES[0].name,
    plan: `${MEMBERSHIPS[0].name} (${MEMBERSHIPS[0].price} EGP)`,
    startDate: todayISO(),
  });

  // Gate Scanner State
  const [scanInput, setScanInput] = useState('');
  const [lastScanResult, setLastScanResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanHandlerRef = useRef(null);

  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    async function hydrateFromCloud() {
      const [remoteMembers, remoteSignups, remoteLogs] = await Promise.all([
        fetchMembersFromCloud(),
        fetchSignupsFromCloud(),
        fetchLogsFromCloud(),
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

  // Stop camera on unmount or tab switch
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
          setCameraError(
            'Camera stream active. Browser BarcodeDetector API not available—use the QR input box below.'
          );
        }
      } catch {
        setCameraError(
          'No camera detected or permission denied. Use the QR Token input or Quick-Simulate buttons below.'
        );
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
    const planMembers = enrichedMembers.filter((m) => m.plan.includes(plan.name));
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
      m.branch.toLowerCase().includes(q) ||
      m.phone.toLowerCase().includes(q);
    const matchesFilter = statusFilter === 'all' || m.subState.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const handleAddMember = (e) => {
    e.preventDefault();
    const nextNum = 1001 + members.length + Math.floor(Math.random() * 50);
    const start = newMember.startDate || todayISO();
    const end = addDaysISO(start, 30); // 1 month subscription
    const matchedPlan = MEMBERSHIPS.find((p) =>
      newMember.plan.includes(p.name)
    );
    const planPrice = matchedPlan ? matchedPlan.price : 200;
    const created = {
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
    setMembers((prev) => [created, ...prev]);
    setShowAddModal(false);
    setNewMember({
      name: '',
      phone: '',
      email: '',
      branch: BRANCHES[0].name,
      plan: `${MEMBERSHIPS[0].name} (${MEMBERSHIPS[0].price} EGP)`,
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

  const handleToggleFreeze = (id) => {
    const today = todayISO();
    setMembers((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        if (!m.isFrozen) {
          // Freeze subscription now
          return {
            ...m,
            isFrozen: true,
            frozenAt: today,
          };
        }
        // Resume subscription & extend endDate by frozen duration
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

  const handleResetDemo = () => {
    const fresh = createSeedMembers();
    setMembers(fresh);
    setGateLogs([]);
    setLastScanResult(null);
  };

  const handleDeleteMember = (id) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    if (qrMember?.id === id) setQrMember(null);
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
      const result = {
        granted: false,
        status: 'invalid',
        title: 'ACCESS DENIED — INVALID QR',
        reason: `Unrecognized pass token: "${rawToken}"`,
        member: null,
        timestamp,
      };
      setLastScanResult(result);
      appendGateLog({
        id: Date.now(),
        time: timestamp,
        memberName: 'Unknown Pass',
        memberId: rawToken || '—',
        branch: 'Main Gate',
        granted: false,
        reason: 'Invalid QR code',
      });
      return;
    }

    const state = computeSubscriptionState(found);

    if (state.status === 'frozen') {
      const result = {
        granted: false,
        status: 'frozen',
        title: 'ACCESS DENIED — SUBSCRIPTION FROZEN',
        reason: `Frozen since ${found.frozenAt}. Resume subscription to grant entry.`,
        member: found,
        subState: state,
        timestamp,
      };
      setLastScanResult(result);
      appendGateLog({
        id: Date.now(),
        time: timestamp,
        memberName: found.name,
        memberId: found.id,
        branch: found.branch,
        granted: false,
        reason: 'Subscription frozen',
      });
      return;
    }

    if (state.status === 'expired') {
      const result = {
        granted: false,
        status: 'expired',
        title: 'ACCESS DENIED — SUBSCRIPTION EXPIRED',
        reason: `Expired on ${found.endDate}. Renewal required at reception.`,
        member: found,
        subState: state,
        timestamp,
      };
      setLastScanResult(result);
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

    const result = {
      granted: true,
      status: state.status,
      title: 'ACCESS GRANTED — WELCOME TO ALPHA',
      reason: state.isExpiringSoon
        ? `Reminder: Subscription expires in ${state.daysRemaining} day(s) (${found.endDate}).`
        : `${state.daysRemaining} days remaining (Valid until ${found.endDate}).`,
      member: found,
      subState: state,
      timestamp,
    };
    setLastScanResult(result);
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

  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'expiring_soon':
        return { background: '#2DD4BF', color: '#FFFFFF' };
      case 'frozen':
        return { background: '#2563EB', color: '#FFFFFF' };
      case 'expired':
        return { background: '#7F1D1D', color: '#FFFFFF' };
      default:
        return { background: '#16A34A', color: '#FFFFFF' };
    }
  };

  const handleUnlock = (e) => {
    e.preventDefault();
    const cleaned = passwordInput.trim().toLowerCase();
    if (cleaned === ADMIN_PASSCODE) {
      setIsUnlocked(true);
      setPasswordError('');
      setPasswordInput('');
      try {
        sessionStorage.setItem(ADMIN_AUTH_KEY, '1');
      } catch {
        // Ignore storage error
      }
    } else {
      setPasswordError(
        'كلمة المرور غير صحيحة (تأكد من لغة الكيبورد الإنجليزية — كلمة المرور: alpha2026)'
      );
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setCameraActive(false);
    try {
      sessionStorage.removeItem(ADMIN_AUTH_KEY);
    } catch {
      // Ignore storage error
    }
  };

  if (!isUnlocked) {
    return (
      <>
        <section className="subpage-hero" style={{ paddingBottom: 48 }}>
          <h1 className="heading-yellow">ADMIN ACCESS</h1>
          <p>
            This area is restricted to Alpha Club management. Enter the administrator password to
            manage subscriptions, QR passes, and gate monitoring.
          </p>
        </section>

        <section className="subpage-body" style={{ paddingTop: 40, paddingBottom: 96 }}>
          <div className="alpha-card" style={{ maxWidth: 420, margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#38BDF8' }}>
              <Lock size={22} />
              <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                ENTER ADMIN PASSWORD
              </h2>
            </div>

            <form onSubmit={handleUnlock}>
              <div className="form-field" style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  className="form-input"
                  style={{ paddingRight: 44 }}
                  placeholder="Admin password (alpha2026)"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#9c9c9c',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordError && (
                <p style={{ color: '#F87171', fontSize: 13, marginBottom: 12 }}>{passwordError}</p>
              )}
              <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ width: '100%' }}>
                UNLOCK ADMIN PORTAL
              </button>
              <p style={{ fontSize: 12, color: '#9c9c9c', marginTop: 12, textAlign: 'center' }}>
                Default passcode: <strong style={{ color: '#38BDF8' }}>alpha2026</strong>
              </p>
            </form>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section className="subpage-hero" style={{ paddingBottom: 40 }}>
        <h1 className="heading-yellow">ALPHA ADMIN &amp; GATE CONTROL</h1>
        <p>
          Manage 1-month memberships, 3-day expiry alerts, subscription freezes, unique QR passes,
          and live gym entry monitoring.
        </p>

        {/* Sub-navigation Tabs */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 12,
            marginTop: 28,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`btn-sharp ${
              activeTab === 'members' ? 'btn-sharp--yellow' : 'btn-sharp--outline'
            }`}
          >
            <UserPlus size={16} /> MEMBERS &amp; SUBSCRIPTIONS
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`btn-sharp ${
              activeTab === 'analytics' ? 'btn-sharp--yellow' : 'btn-sharp--outline'
            }`}
          >
            <BarChart3 size={16} /> INCOME &amp; ANALYTICS
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('offers')}
            className={`btn-sharp ${
              activeTab === 'offers' ? 'btn-sharp--yellow' : 'btn-sharp--outline'
            }`}
          >
            <Megaphone size={16} /> OFFERS &amp; NEWS BAR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gate')}
            className={`btn-sharp ${
              activeTab === 'gate' ? 'btn-sharp--yellow' : 'btn-sharp--outline'
            }`}
          >
            <ScanLine size={16} /> GATE ENTRY MONITOR (QR)
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="btn-sharp btn-sharp--outline"
            title="Lock Admin Portal"
          >
            <Lock size={15} /> LOCK
          </button>
        </div>

        <div style={{ marginTop: 16, fontSize: 12, color: '#9ca3af' }}>
          Database:{' '}
          <strong style={{ color: isCloudDbConfigured() ? '#4ADE80' : '#2DD4BF' }}>
            {isCloudDbConfigured() ? 'Cloudflare D1 Connected' : 'Local Persistent DB Active'}
          </strong>{' '}
          · Saved Registrations: <strong>{cloudSignups.length}</strong>
        </div>
      </section>

      <section className="subpage-body" style={{ paddingTop: 36 }}>
        {/* KPI Summary Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 16,
            marginBottom: 28,
          }}
        >
          <div className="alpha-card" style={{ padding: 20, borderColor: 'rgba(22, 163, 74, 0.5)' }}>
            <span style={{ fontSize: 12, color: '#4ADE80', textTransform: 'uppercase' }}>
              Total Income
            </span>
            <strong className="font-heading" style={{ fontSize: 30, color: '#4ADE80' }}>
              {totalIncome.toLocaleString()} EGP
            </strong>
          </div>
          <div className="alpha-card" style={{ padding: 20 }}>
            <span style={{ fontSize: 12, color: '#9c9c9c', textTransform: 'uppercase' }}>
              Total Members
            </span>
            <strong className="font-heading" style={{ fontSize: 32, color: '#FFFFFF' }}>
              {members.length}
            </strong>
          </div>
          <div className="alpha-card" style={{ padding: 20 }}>
            <span style={{ fontSize: 12, color: '#9c9c9c', textTransform: 'uppercase' }}>
              Active Passes
            </span>
            <strong className="font-heading" style={{ fontSize: 32, color: '#16A34A' }}>
              {activeCount}
            </strong>
          </div>
          <div
            className="alpha-card"
            style={{
              padding: 20,
              borderColor: expiringSoonMembers.length > 0 ? '#2DD4BF' : undefined,
            }}
          >
            <span style={{ fontSize: 12, color: '#38BDF8', textTransform: 'uppercase' }}>
              Expiring ≤ 3 Days
            </span>
            <strong className="font-heading" style={{ fontSize: 32, color: '#38BDF8' }}>
              {expiringSoonMembers.length}
            </strong>
          </div>
          <div className="alpha-card" style={{ padding: 20 }}>
            <span style={{ fontSize: 12, color: '#9c9c9c', textTransform: 'uppercase' }}>
              Frozen / Paused
            </span>
            <strong className="font-heading" style={{ fontSize: 32, color: '#60A5FA' }}>
              {frozenCount}
            </strong>
          </div>
          <div className="alpha-card" style={{ padding: 20 }}>
            <span style={{ fontSize: 12, color: '#9c9c9c', textTransform: 'uppercase' }}>
              Gate Scans Logged
            </span>
            <strong className="font-heading" style={{ fontSize: 32, color: '#FFFFFF' }}>
              {gateLogs.length}
            </strong>
          </div>
        </div>

        {/* 3-Day Expiry Alert Banner */}
        {expiringSoonMembers.length > 0 && (
          <div
            style={{
              background: 'rgba(45, 212, 191, 0.1)',
              border: '1px solid #2DD4BF',
              padding: '20px 24px',
              marginBottom: 28,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#38BDF8',
                fontWeight: 700,
                fontSize: 15,
                marginBottom: 12,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              <AlertTriangle size={20} />
              3-Day Expiration Alert ({expiringSoonMembers.length}{' '}
              {expiringSoonMembers.length === 1 ? 'member' : 'members'} expiring within 3 days)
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
                    gap: 12,
                    background: '#141416',
                    padding: '10px 14px',
                    border: '1px solid rgba(45, 212, 191,0.25)',
                  }}
                >
                  <div>
                    <strong style={{ color: '#FFFFFF' }}>{m.name}</strong>{' '}
                    <span style={{ color: '#9c9c9c', fontSize: 13 }}>
                      ({m.id} · {m.branch}) — Ends {m.endDate} (
                      <strong style={{ color: '#38BDF8' }}>
                        {m.subState.daysRemaining === 0
                          ? 'Today'
                          : `${m.subState.daysRemaining} day(s) left`}
                      </strong>
                      )
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <a
                      href={buildWhatsAppAlertUrl(m, m.subState.daysRemaining)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markWaSent(m.id)}
                      className="btn-sharp"
                      style={{
                        padding: '8px 14px',
                        fontSize: 11,
                        background: '#25D366',
                        color: '#000000',
                      }}
                    >
                      <MessageCircle size={13} />{' '}
                      {waSentIds.includes(m.id) ? 'WHATSAPP SENT ✓' : 'WHATSAPP ALERT'}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRenewMember(m.id)}
                      className="btn-sharp btn-sharp--yellow"
                      style={{ padding: '8px 16px', fontSize: 11 }}
                    >
                      <RefreshCw size={13} /> RENEW +1 MONTH
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: MEMBERS & SUBSCRIPTIONS */}
        {activeTab === 'members' && (
          <div>
            {/* Toolbar */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                marginBottom: 20,
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 380 }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#9c9c9c',
                  }}
                />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Search name, ID, phone, or branch..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'expiring_soon', label: 'Expiring ≤3d' },
                  { id: 'frozen', label: 'Frozen' },
                  { id: 'expired', label: 'Expired' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`btn-sharp ${
                      statusFilter === f.id ? 'btn-sharp--white' : 'btn-sharp--outline'
                    }`}
                    style={{ padding: '9px 14px', fontSize: 11 }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="btn-sharp btn-sharp--yellow"
                  style={{ padding: '11px 18px' }}
                >
                  <Plus size={16} /> NEW MEMBER
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="btn-sharp btn-sharp--outline"
                  style={{ padding: '11px 14px' }}
                  title="Reset demo members"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
            </div>

            {/* Members Table */}
            <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  background: '#141416',
                  fontSize: 14,
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: '#1d1d20',
                      color: '#38BDF8',
                      fontSize: 12,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                    }}
                  >
                    <th style={{ padding: '14px 16px' }}>Member</th>
                    <th style={{ padding: '14px 16px' }}>Plan &amp; Price</th>
                    <th style={{ padding: '14px 16px' }}>Start → End (1 Mo)</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                    <th style={{ padding: '14px 16px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr
                      key={m.id}
                      style={{
                        borderTop: '1px solid rgba(255,255,255,0.07)',
                      }}
                    >
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600, color: '#FFFFFF' }}>{m.name}</div>
                        <div style={{ fontSize: 12, color: '#9c9c9c' }}>
                          {m.id} · {m.phone}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: 13 }}>
                        <div style={{ fontWeight: 700, color: '#38BDF8' }}>
                          {m.price ?? 200} EGP
                        </div>
                        <div style={{ fontSize: 12, color: '#d4d4d8' }}>{m.plan}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div>
                          {m.startDate} → <strong style={{ color: '#38BDF8' }}>{m.endDate}</strong>
                        </div>
                        <div style={{ fontSize: 12, color: '#9c9c9c' }}>
                          {m.isFrozen
                            ? `Frozen since ${m.frozenAt} (${m.subState.daysRemaining}d banked)`
                            : m.subState.daysRemaining >= 0
                            ? `${m.subState.daysRemaining} days remaining`
                            : `Expired ${Math.abs(m.subState.daysRemaining)} days ago`}
                          {m.totalFrozenDays > 0 && ` · +${m.totalFrozenDays}d freeze comp`}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span
                          style={{
                            ...getStatusBadgeStyle(m.subState.status),
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            padding: '4px 10px',
                            display: 'inline-block',
                          }}
                        >
                          {m.subState.label}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => setQrMember(m)}
                            className="btn-sharp btn-sharp--white"
                            style={{ padding: '7px 12px', fontSize: 11 }}
                          >
                            <QrCode size={14} /> QR
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFreeze(m.id)}
                            className="btn-sharp btn-sharp--outline"
                            style={{ padding: '7px 12px', fontSize: 11 }}
                          >
                            {m.isFrozen ? (
                              <>
                                <PlayCircle size={14} /> RESUME
                              </>
                            ) : (
                              <>
                                <PauseCircle size={14} /> FREEZE
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRenewMember(m.id)}
                            className="btn-sharp btn-sharp--yellow"
                            style={{ padding: '7px 12px', fontSize: 11 }}
                          >
                            <RefreshCw size={14} /> RENEW
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m.id)}
                            className="btn-sharp btn-sharp--outline"
                            style={{
                              padding: '7px 10px',
                              fontSize: 11,
                              borderColor: 'rgba(45, 212, 191, 0.5)',
                              color: '#FCA5A5',
                            }}
                            title="Delete subscription"
                            aria-label={`Delete ${m.name}`}
                          >
                            <Trash2 size={14} /> DELETE
                          </button>
                          {m.subState.isExpiringSoon && (
                            <a
                              href={buildWhatsAppAlertUrl(m, m.subState.daysRemaining)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => markWaSent(m.id)}
                              className="btn-sharp"
                              style={{
                                padding: '7px 12px',
                                fontSize: 11,
                                background: '#25D366',
                                color: '#000000',
                              }}
                              title="Send 3-day expiry WhatsApp alert"
                            >
                              <MessageCircle size={14} />{' '}
                              {waSentIds.includes(m.id) ? 'SENT ✓' : 'WA'}
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredMembers.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 28, textAlign: 'center', color: '#9c9c9c' }}>
                        No members match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: INCOME & SUBSCRIPTION ANALYTICS */}
        {activeTab === 'analytics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div className="cards-grid-2">
              {/* Total Income & Plan Breakdown */}
              <div className="alpha-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                    SUBSCRIPTION PLAN BREAKDOWN
                  </h2>
                  <span style={{ color: '#4ADE80', fontWeight: 700, fontSize: 18 }}>
                    {totalIncome.toLocaleString()} EGP TOTAL
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {planBreakdown.map((item) => {
                    const pct = totalIncome > 0 ? Math.round((item.revenue / totalIncome) * 100) : 0;
                    return (
                      <div key={item.id}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 14,
                            marginBottom: 6,
                          }}
                        >
                          <span>
                            <strong>{item.name}</strong> ({item.price} EGP) · {item.count} member(s)
                          </span>
                          <strong style={{ color: '#38BDF8' }}>
                            {item.revenue.toLocaleString()} EGP ({pct}%)
                          </strong>
                        </div>
                        <div
                          style={{
                            height: 10,
                            background: '#0b0b0c',
                            border: '1px solid rgba(255,255,255,0.1)',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: '#2DD4BF',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Status Distribution */}
              <div className="alpha-card">
                <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                  SUBSCRIPTION HEALTH
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div style={{ background: '#111113', padding: 16, borderLeft: '3px solid #16A34A' }}>
                    <div style={{ fontSize: 12, color: '#9c9c9c' }}>ACTIVE (INCL. EXPIRING)</div>
                    <div className="font-heading" style={{ fontSize: 28, color: '#4ADE80' }}>
                      {activeCount}
                    </div>
                  </div>
                  <div style={{ background: '#111113', padding: 16, borderLeft: '3px solid #2DD4BF' }}>
                    <div style={{ fontSize: 12, color: '#9c9c9c' }}>EXPIRING ≤ 3 DAYS</div>
                    <div className="font-heading" style={{ fontSize: 28, color: '#38BDF8' }}>
                      {expiringSoonMembers.length}
                    </div>
                  </div>
                  <div style={{ background: '#111113', padding: 16, borderLeft: '3px solid #2563EB' }}>
                    <div style={{ fontSize: 12, color: '#9c9c9c' }}>FROZEN / PAUSED</div>
                    <div className="font-heading" style={{ fontSize: 28, color: '#60A5FA' }}>
                      {frozenCount}
                    </div>
                  </div>
                  <div style={{ background: '#111113', padding: 16, borderLeft: '3px solid #DC2626' }}>
                    <div style={{ fontSize: 12, color: '#9c9c9c' }}>EXPIRED</div>
                    <div className="font-heading" style={{ fontSize: 28, color: '#F87171' }}>
                      {expiredCount}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Per-Member Income Ledger */}
            <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  background: '#141416',
                  fontSize: 14,
                  textAlign: 'left',
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: '#1d1d20',
                      color: '#38BDF8',
                      fontSize: 12,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                    }}
                  >
                    <th style={{ padding: '14px 16px' }}>Member</th>
                    <th style={{ padding: '14px 16px' }}>Plan</th>
                    <th style={{ padding: '14px 16px' }}>Monthly Price</th>
                    <th style={{ padding: '14px 16px' }}>Total Paid</th>
                    <th style={{ padding: '14px 16px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedMembers.map((m) => (
                    <tr key={m.id} style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <strong>{m.name}</strong>{' '}
                        <span style={{ color: '#9c9c9c', fontSize: 12 }}>({m.id})</span>
                      </td>
                      <td style={{ padding: '12px 16px', color: '#d4d4d8' }}>{m.plan}</td>
                      <td style={{ padding: '12px 16px', color: '#38BDF8', fontWeight: 700 }}>
                        {m.price ?? 200} EGP
                      </td>
                      <td style={{ padding: '12px 16px', color: '#4ADE80', fontWeight: 700 }}>
                        {(m.totalPaid ?? m.price ?? 200).toLocaleString()} EGP
                      </td>
                      <td style={{ padding: '12px 16px' }}>{m.subState.label}</td>
                    </tr>
                  ))}
                  <tr
                    style={{
                      borderTop: '2px solid #2DD4BF',
                      background: '#1a1a1d',
                      fontWeight: 700,
                    }}
                  >
                    <td colSpan={3} style={{ padding: '14px 16px', color: '#38BDF8' }}>
                      INCOME TOTAL ({enrichedMembers.length} MEMBERS)
                    </td>
                    <td colSpan={2} style={{ padding: '14px 16px', color: '#4ADE80', fontSize: 16 }}>
                      {totalIncome.toLocaleString()} EGP
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: OFFERS & NEWS BAR MANAGER */}
        {activeTab === 'offers' && (
          <div className="cards-grid-2" style={{ alignItems: 'start' }}>
            <div className="alpha-card">
              <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                ADD OFFER TO NEWS BAR
              </h2>
              <p style={{ fontSize: 13, color: '#9c9c9c' }}>
                Any active offer added or edited here appears immediately in the top yellow News
                &amp; Offers Bar across the website.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newOfferText.trim() || !onUpdateOffers) return;
                  const created = {
                    id: `offer-${Date.now()}`,
                    badge: newOfferBadge.trim() || '🔥 عرض خاص',
                    text: newOfferText.trim(),
                    active: true,
                  };
                  onUpdateOffers([created, ...offers]);
                  setNewOfferText('');
                }}
              >
                <div className="form-field">
                  <input
                    className="form-input"
                    placeholder="Badge (e.g. 🔥 عرض الافتتاح)"
                    value={newOfferBadge}
                    onChange={(e) => setNewOfferBadge(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <textarea
                    required
                    rows={3}
                    className="form-textarea"
                    placeholder="Offer text shown in the top ticker bar..."
                    value={newOfferText}
                    onChange={(e) => setNewOfferText(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ width: '100%' }}>
                  <Plus size={16} /> PUBLISH TO NEWS BAR
                </button>
              </form>
            </div>

            <div className="alpha-card">
              <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                ACTIVE &amp; SAVED OFFERS ({offers.length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    style={{
                      background: '#111113',
                      padding: 14,
                      border: `1px solid ${
                        offer.active ? 'rgba(45, 212, 191,0.4)' : 'rgba(255,255,255,0.08)'
                      }`,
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
                            className="btn-sharp btn-sharp--yellow"
                            style={{ padding: '7px 14px', fontSize: 11 }}
                            onClick={() => {
                              onUpdateOffers?.(
                                offers.map((o) =>
                                  o.id === offer.id
                                    ? {
                                        ...o,
                                        badge: editingOfferBadge.trim() || o.badge,
                                        text: editingOfferText.trim() || o.text,
                                      }
                                    : o
                                )
                              );
                              setEditingOfferId(null);
                            }}
                          >
                            SAVE
                          </button>
                          <button
                            type="button"
                            className="btn-sharp btn-sharp--outline"
                            style={{ padding: '7px 14px', fontSize: 11 }}
                            onClick={() => setEditingOfferId(null)}
                          >
                            CANCEL
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ marginBottom: 8 }}>
                          <span
                            style={{
                              background: '#2DD4BF',
                              color: '#000',
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '2px 8px',
                              marginRight: 8,
                            }}
                          >
                            {offer.badge}
                          </span>
                          <span style={{ fontSize: 14, color: offer.active ? '#fff' : '#9c9c9c' }}>
                            {offer.text}
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          <button
                            type="button"
                            className="btn-sharp btn-sharp--outline"
                            style={{ padding: '6px 10px', fontSize: 11 }}
                            onClick={() => {
                              setEditingOfferId(offer.id);
                              setEditingOfferBadge(offer.badge);
                              setEditingOfferText(offer.text);
                            }}
                          >
                            <Edit3 size={13} /> EDIT
                          </button>
                          <button
                            type="button"
                            className="btn-sharp btn-sharp--white"
                            style={{ padding: '6px 10px', fontSize: 11 }}
                            onClick={() =>
                              onUpdateOffers?.(
                                offers.map((o) =>
                                  o.id === offer.id ? { ...o, active: !o.active } : o
                                )
                              )
                            }
                          >
                            {offer.active ? 'HIDE' : 'SHOW'}
                          </button>
                          <button
                            type="button"
                            className="btn-sharp btn-sharp--outline"
                            style={{ padding: '6px 10px', fontSize: 11, color: '#F87171' }}
                            onClick={() =>
                              onUpdateOffers?.(offers.filter((o) => o.id !== offer.id))
                            }
                          >
                            <Trash2 size={13} /> DELETE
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

        {/* TAB 4: GATE ENTRY MONITOR (QR SCANNER) */}
        {activeTab === 'gate' && (
          <div className="cards-grid-2" style={{ alignItems: 'start' }}>
            {/* Left: Scanner Controls & Decision */}
            <div className="alpha-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                  QR GATE SCANNER
                </h2>
                <button
                  type="button"
                  onClick={() => setCameraActive((prev) => !prev)}
                  className={`btn-sharp ${
                    cameraActive ? 'btn-sharp--yellow' : 'btn-sharp--outline'
                  }`}
                  style={{ padding: '8px 14px', fontSize: 11 }}
                >
                  <Camera size={14} /> {cameraActive ? 'STOP CAMERA' : 'USE CAMERA'}
                </button>
              </div>

              {cameraActive && (
                <div
                  style={{
                    background: '#000',
                    border: '1px solid #2DD4BF',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    style={{ width: '100%', maxHeight: 240, objectFit: 'cover' }}
                  />
                </div>
              )}

              {cameraError && (
                <p style={{ fontSize: 12, color: '#38BDF8', background: '#111', padding: 10 }}>
                  {cameraError}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!scanInput.trim()) return;
                  handleScanToken(scanInput);
                  setScanInput('');
                }}
                style={{ display: 'flex', gap: 8 }}
              >
                <input
                  type="text"
                  className="form-input"
                  placeholder="Scan or paste QR token (e.g. ALP-1001 or ALPHA|ALP-1001|...)"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                />
                <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ flexShrink: 0 }}>
                  <ScanLine size={16} /> SCAN
                </button>
              </form>

              {/* Quick Test Buttons */}
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: '#9c9c9c',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    marginBottom: 8,
                  }}
                >
                  Quick Simulate Member Scan:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {enrichedMembers.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleScanToken(buildQrToken(m))}
                      className="btn-sharp btn-sharp--outline"
                      style={{ padding: '6px 10px', fontSize: 11 }}
                    >
                      {m.id} ({m.subState.label})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleScanToken('INVALID-QR-999')}
                    className="btn-sharp btn-sharp--outline"
                    style={{ padding: '6px 10px', fontSize: 11, borderColor: '#DC2626', color: '#FCA5A5' }}
                  >
                    INVALID QR
                  </button>
                </div>
              </div>

              {/* Gate Decision Display */}
              {lastScanResult && (
                <div
                  style={{
                    padding: 20,
                    background: '#0d0d0f',
                    border: `2px solid ${
                      lastScanResult.granted
                        ? '#16A34A'
                        : lastScanResult.status === 'frozen'
                        ? '#2563EB'
                        : '#DC2626'
                    }`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontWeight: 700,
                      fontSize: 16,
                      color: lastScanResult.granted
                        ? '#4ADE80'
                        : lastScanResult.status === 'frozen'
                        ? '#60A5FA'
                        : '#F87171',
                      marginBottom: 8,
                    }}
                  >
                    {lastScanResult.granted ? (
                      <ShieldCheck size={22} />
                    ) : (
                      <ShieldAlert size={22} />
                    )}
                    {lastScanResult.title}
                  </div>
                  {lastScanResult.member && (
                    <div style={{ fontSize: 14, color: '#FFFFFF', marginBottom: 6 }}>
                      <strong>{lastScanResult.member.name}</strong> ({lastScanResult.member.id}) —{' '}
                      {lastScanResult.member.branch}
                    </div>
                  )}
                  <p style={{ fontSize: 13, color: '#d4d4d8', marginBottom: 12 }}>
                    {lastScanResult.reason}
                  </p>

                  {lastScanResult.status === 'frozen' && lastScanResult.member && (
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleFreeze(lastScanResult.member.id);
                        setLastScanResult(null);
                      }}
                      className="btn-sharp btn-sharp--white"
                      style={{ padding: '8px 14px', fontSize: 11 }}
                    >
                      <PlayCircle size={14} /> RESUME SUBSCRIPTION NOW
                    </button>
                  )}
                  {lastScanResult.status === 'expired' && lastScanResult.member && (
                    <button
                      type="button"
                      onClick={() => {
                        handleRenewMember(lastScanResult.member.id);
                        setLastScanResult(null);
                      }}
                      className="btn-sharp btn-sharp--yellow"
                      style={{ padding: '8px 14px', fontSize: 11 }}
                    >
                      <RefreshCw size={14} /> RENEW +1 MONTH NOW
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Live Entry Audit Log */}
            <div className="alpha-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="heading-yellow" style={{ fontSize: 22 }}>
                  LIVE ENTRY LOG
                </h2>
                <span style={{ fontSize: 12, color: '#9c9c9c' }}>{gateLogs.length} events</span>
              </div>

              {gateLogs.length === 0 ? (
                <p style={{ color: '#9c9c9c', fontSize: 14, padding: '20px 0' }}>
                  No scans recorded yet. Scan a member QR pass or click one of the Quick Simulate
                  buttons on the left.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
                  {gateLogs.map((log) => (
                    <div
                      key={log.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        padding: '12px 14px',
                        background: '#111113',
                        borderLeft: `3px solid ${log.granted ? '#16A34A' : '#DC2626'}`,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {log.granted ? (
                            <CheckCircle2 size={15} color="#4ADE80" />
                          ) : (
                            <XCircle size={15} color="#F87171" />
                          )}
                          {log.memberName}{' '}
                          <span style={{ fontSize: 12, color: '#9c9c9c', fontWeight: 400 }}>
                            ({log.memberId})
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: '#9c9c9c' }}>
                          {log.branch} · {log.reason}
                        </div>
                      </div>
                      <span style={{ fontSize: 12, color: '#38BDF8', whiteSpace: 'nowrap' }}>
                        {log.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Add New Member Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setShowAddModal(false)}
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
            <h3 className="heading-yellow" style={{ fontSize: 24, marginBottom: 6 }}>
              ADD 1-MONTH SUBSCRIPTION
            </h3>
            <p style={{ fontSize: 13, color: '#9c9c9c', marginBottom: 18 }}>
              Generates a 30-day membership and a unique scannable QR pass automatically.
            </p>
            <form onSubmit={handleAddMember}>
              <div className="form-field">
                <input
                  required
                  className="form-input"
                  placeholder="Member Full Name"
                  value={newMember.name}
                  onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                />
              </div>
              <div className="form-field">
                <input
                  required
                  className="form-input"
                  placeholder="Phone Number (+20 ...)"
                  value={newMember.phone}
                  onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                />
              </div>
              <div className="form-field">
                <input
                  type="email"
                  className="form-input"
                  placeholder="Email Address (optional)"
                  value={newMember.email}
                  onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                />
              </div>
              <div className="form-field">
                <select
                  className="form-select"
                  value={newMember.plan}
                  onChange={(e) => setNewMember({ ...newMember, plan: e.target.value })}
                >
                  {MEMBERSHIPS.map((p) => (
                    <option key={p.id} value={`${p.name} (${p.price} EGP)`}>
                      {p.name} — {p.price} EGP / Month
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <select
                  className="form-select"
                  value={newMember.branch}
                  onChange={(e) => setNewMember({ ...newMember, branch: e.target.value })}
                >
                  {BRANCHES.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label style={{ fontSize: 12, color: '#9c9c9c' }}>
                  Start Date (Auto-expires in 30 days: {addDaysISO(newMember.startDate, 30)})
                </label>
                <input
                  type="date"
                  required
                  className="form-input"
                  value={newMember.startDate}
                  onChange={(e) => setNewMember({ ...newMember, startDate: e.target.value })}
                />
              </div>
              <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ width: '100%' }}>
                CREATE MEMBER &amp; QR PASS
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Member QR Pass Modal */}
      <QrPassModal
        member={qrMember}
        onClose={() => setQrMember(null)}
        onTestInScanner={(token) => {
          setQrMember(null);
          setActiveTab('gate');
          handleScanToken(token);
        }}
      />
    </>
  );
}
