import { useState } from 'react';
import { Check, Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { BRANCHES, CLASSES_LIST, MEMBERSHIPS } from '../data/alphaData';
import { buildGeneralWhatsAppUrl, buildMembershipWhatsAppUrl } from '../utils/subscriptionUtils';

export function MembershipsPage() {
  return (
    <>
      <section className="subpage-hero">
        <h1 className="heading-yellow">MEMBERSHIPS</h1>
        <p>
          Choose the Alpha plan that fits your training rhythm—subscribe directly via Club Admin
          WhatsApp (+20 15 50580437).
        </p>
      </section>

      <section className="subpage-body">
        <div className="cards-grid-3">
          {MEMBERSHIPS.map((plan) => (
            <div key={plan.id} className="alpha-card">
              <div>
                <span
                  style={{
                    display: 'inline-block',
                    background: '#2DD4BF',
                    color: '#FFFFFF',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    padding: '4px 10px',
                    marginBottom: 14,
                  }}
                >
                  {plan.badge}
                </span>
                <h2 className="font-heading" style={{ fontSize: 26, marginBottom: 6 }}>
                  {plan.name}
                </h2>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 20 }}>
                  <span style={{ fontSize: 32, fontWeight: 700, color: '#38BDF8' }}>
                    EGP {plan.price.toLocaleString()}
                  </span>
                  <span style={{ fontSize: 14, color: '#9c9c9c' }}>/ {plan.period}</span>
                </div>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15 }}
                    >
                      <Check size={16} color="#2DD4BF" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={buildMembershipWhatsAppUrl(plan)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sharp"
                style={{
                  width: '100%',
                  marginTop: 12,
                  background: '#25D366',
                  color: '#000000',
                  fontWeight: 700,
                }}
              >
                <MessageCircle size={16} /> SUBSCRIBE VIA WHATSAPP
              </a>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function ClassesPage({ onOpenSignUp }) {
  const categories = ['All', ...new Set(CLASSES_LIST.map((c) => c.category))];
  const [selectedCat, setSelectedCat] = useState('All');

  const filtered =
    selectedCat === 'All'
      ? CLASSES_LIST
      : CLASSES_LIST.filter((c) => c.category === selectedCat);

  return (
    <>
      <section className="subpage-hero">
        <h1 className="heading-yellow">GROUP CLASSES</h1>
        <p>
          High-energy studio experiences engineered for strength, conditioning, mobility, and
          unstoppable momentum.
        </p>
      </section>

      <section className="subpage-body">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            justifyContent: 'center',
            marginBottom: 40,
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`btn-sharp ${
                selectedCat === cat ? 'btn-sharp--yellow' : 'btn-sharp--outline'
              }`}
              style={{ padding: '10px 20px' }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="cards-grid-3">
          {filtered.map((cls) => (
            <div key={cls.id} className="alpha-card">
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#38BDF8',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    marginBottom: 8,
                  }}
                >
                  {cls.category} · {cls.duration}
                </div>
                <h2 className="font-heading" style={{ fontSize: 22, marginBottom: 10 }}>
                  {cls.name}
                </h2>
                <p style={{ fontSize: 14, color: '#d4d4d8', marginBottom: 16 }}>
                  {cls.description}
                </p>
                <div style={{ fontSize: 13, color: '#9c9c9c', marginBottom: 4 }}>
                  <strong style={{ color: '#fafafa' }}>Intensity:</strong> {cls.intensity}
                </div>
                <div style={{ fontSize: 13, color: '#9c9c9c' }}>
                  <strong style={{ color: '#fafafa' }}>Schedule:</strong> {cls.schedule}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSignUp}
                className="btn-sharp btn-sharp--white"
                style={{ width: '100%' }}
              >
                BOOK FREE TRIAL
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function LocationsPage({ onOpenSignUp }) {
  return (
    <>
      <section className="subpage-hero">
        <h1 className="heading-yellow">OUR LOCATION</h1>
        <p>
          Our flagship Alpha club in Mahallat Al-Ziyad, Samannoud Center, Gharbia—built with
          Olympic lifting platforms, group studios, and smart QR entry.
        </p>
      </section>

      <section className="subpage-body">
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {BRANCHES.map((branch) => (
            <div key={branch.id} className="alpha-card">
              <div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    color: '#38BDF8',
                    textTransform: 'uppercase',
                  }}
                >
                  {branch.city}
                </span>
                <h2 className="font-heading" style={{ fontSize: 22, margin: '6px 0 14px' }}>
                  {branch.name}
                </h2>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    fontSize: 14,
                    color: '#d4d4d8',
                    marginBottom: 18,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8 }}>
                    <MapPin size={16} color="#2DD4BF" style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{branch.address}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Clock size={16} color="#2DD4BF" style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{branch.hours}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Phone size={16} color="#2DD4BF" style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{branch.phone}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {branch.highlights.map((h) => (
                    <span
                      key={h}
                      style={{
                        fontSize: 11,
                        padding: '4px 8px',
                        background: '#0d0d0d',
                        border: '1px solid rgba(255,255,255,0.12)',
                        color: '#fafafa',
                      }}
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSignUp}
                className="btn-sharp btn-sharp--yellow"
                style={{ width: '100%' }}
              >
                CLAIM GUEST PASS
              </button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function FranchisePage() {
  const [sent, setSent] = useState(false);

  return (
    <>
      <section className="subpage-hero">
        <h1 className="heading-yellow">OWN AN ALPHA FRANCHISE</h1>
        <p>
          Partner with Egypt’s fastest-growing premium strength and performance brand. Full turnkey
          club design, equipment sourcing, and operational playbooks.
        </p>
      </section>

      <section className="subpage-body">
        <div className="cards-grid-2" style={{ alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <h2 className="heading-yellow" style={{ fontSize: 28 }}>
              WHY PARTNER WITH ALPHA?
            </h2>
            <p style={{ color: '#d4d4d8', lineHeight: 1.75 }}>
              Alpha combines iconic visual identity, science-backed programming, and high-retention
              community culture. Our franchise partners receive end-to-end architectural planning,
              coach certification, and centralized marketing support.
            </p>
            <div className="alpha-card">
              <h3 className="font-heading" style={{ color: '#38BDF8', fontSize: 20 }}>
                FRANCHISE SUPPORT INCLUDES
              </h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <li style={{ display: 'flex', gap: 10 }}>
                  <Check size={16} color="#2DD4BF" /> Site selection & 3D floor-plan engineering
                </li>
                <li style={{ display: 'flex', gap: 10 }}>
                  <Check size={16} color="#2DD4BF" /> Direct Hammer Strength & Eleiko procurement
                </li>
                <li style={{ display: 'flex', gap: 10 }}>
                  <Check size={16} color="#2DD4BF" /> Alpha Academy trainer & staff onboarding
                </li>
              </ul>
            </div>
          </div>

          <div className="alpha-card">
            <h3 className="heading-yellow" style={{ fontSize: 22 }}>
              FRANCHISE INQUIRY
            </h3>
            {sent ? (
              <p style={{ color: '#38BDF8', fontSize: 15 }}>
                Thank you! Our Alpha Expansion Team will contact you within 48 hours.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
              >
                <div className="form-field">
                  <input required className="form-input" placeholder="Full Name" />
                </div>
                <div className="form-field">
                  <input required type="email" className="form-input" placeholder="Email Address" />
                </div>
                <div className="form-field">
                  <input required className="form-input" placeholder="Target City / Governorate" />
                </div>
                <div className="form-field">
                  <textarea
                    rows={4}
                    className="form-textarea"
                    placeholder="Tell us about your investment background or proposed space..."
                  />
                </div>
                <button type="submit" className="btn-sharp btn-sharp--yellow" style={{ width: '100%' }}>
                  SUBMIT INQUIRY
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

export function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <>
      <section className="subpage-hero">
        <h1 className="heading-yellow">CONTACT ALPHA</h1>
        <p>
          Have a question about memberships, corporate wellness, or personal training? Reach out to
          our member experience team.
        </p>
      </section>

      <section className="subpage-body">
        <div className="cards-grid-2" style={{ alignItems: 'start' }}>
          <div className="alpha-card">
            <h2 className="heading-yellow" style={{ fontSize: 24 }}>
              CLUB ADDRESS &amp; SUPPORT
            </h2>
            <p style={{ color: '#d4d4d8', fontSize: 15 }}>
              محلة زياد، مركز سمنود، محافظة الغربية — Mahallat Al-Ziyad, Samannoud, Gharbia, Egypt
            </p>
            <p style={{ color: '#38BDF8', fontWeight: 600 }}>hello@alphaegypt.com</p>
            <p style={{ color: '#d4d4d8', marginBottom: 16 }}>
              Admin WhatsApp / Hotline: +20 15 50580437 (Daily 8:00 AM – 11:00 PM)
            </p>
            <a
              href={buildGeneralWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sharp"
              style={{ background: '#25D366', color: '#000000', fontWeight: 700 }}
            >
              <MessageCircle size={16} /> CHAT ON WHATSAPP
            </a>
          </div>

          <div className="alpha-card">
            <h2 className="heading-yellow" style={{ fontSize: 24 }}>
              SEND A MESSAGE
            </h2>
            {sent ? (
              <p style={{ color: '#38BDF8' }}>
                Message received! Our team will get back to you shortly.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
              >
                <div className="form-field">
                  <input required className="form-input" placeholder="Your Name" />
                </div>
                <div className="form-field">
                  <input required type="email" className="form-input" placeholder="Email Address" />
                </div>
                <div className="form-field">
                  <select className="form-select">
                    {BRANCHES.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <textarea required rows={4} className="form-textarea" placeholder="How can we help?" />
                </div>
                <button type="submit" className="btn-sharp btn-sharp--white" style={{ width: '100%' }}>
                  SEND MESSAGE
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
