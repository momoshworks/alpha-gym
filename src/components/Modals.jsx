import { useState } from 'react';
import { MessageCircle, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { BRANCHES, CLASSES_LIST, MEMBERSHIPS } from '../data/alphaData';
import { buildGeneralWhatsAppUrl } from '../utils/subscriptionUtils';
import { saveSignupRecord } from '../utils/cloudDb';

export function SignUpModal({ isOpen, onClose }) {
  const [form, setForm] = useState({
    firstName: '',
    countryCode: '+20',
    phone: '',
    email: '',
    branch: BRANCHES[0].name,
  });
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    saveSignupRecord({
      name: form.firstName.trim(),
      phone: `${form.countryCode} ${form.phone.trim()}`,
      email: form.email.trim(),
      branch: form.branch,
    });
    setSubmitted(true);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        <h2
          id="signup-modal-title"
          className="heading-yellow"
          style={{ fontSize: 30, marginBottom: 8, textAlign: 'center' }}
        >
          SIGN UP!
        </h2>
        <p style={{ textAlign: 'center', fontSize: 14, color: '#d4d4d8', marginBottom: 22 }}>
          Sign up to get the latest news, offers and promotions!
        </p>

        {submitted ? (
          <div style={{ textAlign: 'center', padding: '18px 0' }}>
            <p style={{ color: '#38BDF8', fontWeight: 600, fontSize: 17, marginBottom: 10 }}>
              Welcome to Alpha Egypt, {form.firstName || 'Athlete'}!
            </p>
            <p style={{ fontSize: 14, color: '#d4d4d8', marginBottom: 24 }}>
              Our team at <strong>{form.branch}</strong> will reach out shortly with your exclusive welcome offer.
            </p>
            <button type="button" className="btn-sharp btn-sharp--yellow" onClick={onClose} style={{ width: '100%' }}>
              BACK TO ALPHA
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <input
                type="text"
                required
                placeholder="First name"
                className="form-input"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </div>

            <div className="form-field" style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 10 }}>
              <select
                className="form-select"
                aria-label="Country code"
                value={form.countryCode}
                onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
              >
                <option value="+20">Egypt +20</option>
                <option value="+971">UAE +971</option>
                <option value="+966">KSA +966</option>
                <option value="+44">UK +44</option>
                <option value="+1">US +1</option>
              </select>
              <input
                type="tel"
                required
                placeholder="Phone"
                className="form-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="form-field">
              <input
                type="email"
                required
                placeholder="Email"
                className="form-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="form-field">
              <select
                className="form-select"
                aria-label="Branch"
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="btn-sharp btn-sharp--yellow"
              style={{ width: '100%', marginTop: 6 }}
            >
              SUBMIT
            </button>

            <a
              href={buildGeneralWhatsAppUrl(
                `أهلاً نادي Alpha، اسمي ${form.firstName || 'مشترك جديد'} وأرغب في الاشتراك (${form.phone || ''})`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sharp"
              style={{
                width: '100%',
                marginTop: 8,
                background: '#25D366',
                color: '#000000',
                fontWeight: 700,
              }}
            >
              <MessageCircle size={16} /> OR SUBSCRIBE VIA WHATSAPP
            </a>

            <p style={{ fontSize: 11, color: '#9c9c9c', marginTop: 12, textAlign: 'center', lineHeight: 1.5 }}>
              By submitting, you agree to receive promotional updates and offers from Alpha Egypt. You can unsubscribe at any time.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export function SearchModal({ isOpen, onClose, onNavigate }) {
  const [query, setQuery] = useState('');
  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const membershipHits = MEMBERSHIPS.filter((m) => m.name.toLowerCase().includes(q));
  const classHits = CLASSES_LIST.filter(
    (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
  );
  const branchHits = BRANCHES.filter(
    (b) => b.name.toLowerCase().includes(q) || b.city.toLowerCase().includes(q)
  );

  const goTo = (route) => {
    onNavigate(route);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close search">
          <X size={20} />
        </button>
        <h3 className="heading-yellow" style={{ fontSize: 22, marginBottom: 16 }}>
          SEARCH ALPHA EGYPT
        </h3>
        <div style={{ position: 'relative', marginBottom: 20 }}>
          <Search
            size={18}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9c9c9c' }}
          />
          <input
            type="text"
            autoFocus
            className="form-input"
            style={{ paddingLeft: 38 }}
            placeholder="Search memberships, classes, or branches..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxHeight: 340, overflowY: 'auto' }}>
          {membershipHits.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => goTo('memberships')}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                background: '#1a1a1a',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <span style={{ fontSize: 11, color: '#38BDF8', textTransform: 'uppercase' }}>Membership</span>
              <div style={{ fontWeight: 600 }}>{m.name} — EGP {m.price.toLocaleString()}</div>
            </button>
          ))}
          {classHits.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => goTo('classes')}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                background: '#1a1a1a',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <span style={{ fontSize: 11, color: '#38BDF8', textTransform: 'uppercase' }}>{c.category}</span>
              <div style={{ fontWeight: 600 }}>{c.name}</div>
            </button>
          ))}
          {branchHits.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => goTo('locations')}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                background: '#1a1a1a',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <span style={{ fontSize: 11, color: '#38BDF8', textTransform: 'uppercase' }}>Club · {b.city}</span>
              <div style={{ fontWeight: 600 }}>{b.name}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AccountModal({ isOpen, onClose }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  if (!isOpen) return null;

  const handleLogin = (e) => {
    e.preventDefault();
    setSignedIn(true);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close account modal">
          <X size={20} />
        </button>
        <h3 className="heading-yellow" style={{ fontSize: 24, marginBottom: 10 }}>
          ALPHA MEMBER PORTAL
        </h3>
        {signedIn ? (
          <div style={{ padding: '16px 0' }}>
            <p style={{ color: '#38BDF8', fontWeight: 600, marginBottom: 8 }}>
              Signed in as {email}
            </p>
            <p style={{ fontSize: 14, color: '#d4d4d8', marginBottom: 20 }}>
              Your Alpha Egypt digital pass and class bookings are active.
            </p>
            <button
              type="button"
              className="btn-sharp btn-sharp--white"
              onClick={() => {
                setSignedIn(false);
                onClose();
              }}
            >
              SIGN OUT
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin}>
            <p style={{ fontSize: 14, color: '#9c9c9c', marginBottom: 18 }}>
              Access your membership, class schedule, and billing details.
            </p>
            <div className="form-field">
              <input
                type="email"
                required
                className="form-input"
                placeholder="Member email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="form-field">
              <input
                type="password"
                required
                className="form-input"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ width: '100%' }}>
              SIGN IN
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function CartDrawer({ isOpen, onClose, items, onRemoveItem, onClearCart }) {
  const [checkedOut, setCheckedOut] = useState(false);

  if (!isOpen) return null;

  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handleCheckout = () => {
    setCheckedOut(true);
    onClearCart();
  };

  return (
    <div
      className="modal-backdrop"
      style={{ justifyContent: 'flex-end', padding: 0 }}
      onClick={onClose}
    >
      <div
        style={{
          width: 400,
          maxWidth: '92vw',
          height: '100%',
          background: '#141416',
          borderLeft: '1px solid rgba(45, 212, 191,0.25)',
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              paddingBottom: 16,
              marginBottom: 20,
            }}
          >
            <h3 className="heading-yellow" style={{ fontSize: 22, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShoppingBag size={20} /> YOUR BAG
            </h3>
            <button type="button" onClick={onClose} aria-label="Close bag">
              <X size={20} />
            </button>
          </div>

          {checkedOut ? (
            <div style={{ padding: '24px 0' }}>
              <p style={{ color: '#38BDF8', fontWeight: 600, fontSize: 17, marginBottom: 8 }}>
                Order Confirmed!
              </p>
              <p style={{ fontSize: 14, color: '#d4d4d8' }}>
                Your Alpha Egypt pass/membership has been reserved. Check your email for activation instructions.
              </p>
            </div>
          ) : items.length === 0 ? (
            <p style={{ color: '#9c9c9c', fontSize: 15 }}>
              Your bag is empty. Explore Memberships to get started.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: '#1a1a1a',
                    padding: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.name}</div>
                    <div style={{ fontSize: 13, color: '#38BDF8' }}>
                      EGP {item.price.toLocaleString()} × {item.qty}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                    style={{ color: '#9c9c9c' }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !checkedOut && (
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 18 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 16,
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              <span>Total</span>
              <span style={{ color: '#38BDF8' }}>EGP {total.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="btn-sharp btn-sharp--yellow"
              style={{ width: '100%' }}
            >
              PROCEED TO CHECKOUT
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
