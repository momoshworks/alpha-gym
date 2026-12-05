export default function OffersBar({ offers, onOfferClick }) {
  const activeOffers = (offers || []).filter((o) => o.active);
  if (activeOffers.length === 0) return null;

  const looped = [...activeOffers, ...activeOffers];

  return (
    <div
      className="offers-ticker-bar"
      role="region"
      aria-label="Offers and News Bar"
      onClick={onOfferClick}
      style={{ cursor: 'pointer' }}
      title="عرض الاشتراكات والعروض"
    >
      <div className="offers-ticker-track">
        {looped.map((offer, idx) => (
          <span
            key={`${offer.id}-${idx}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <span style={{ color: '#38BDF8', fontWeight: 700 }}>{offer.badge}</span>
            <span style={{ color: 'rgba(250, 250, 250, 0.88)' }}>{offer.text}</span>
            <span style={{ color: 'rgba(45, 212, 191, 0.35)', marginInlineStart: 12 }}>•</span>
          </span>
        ))}
      </div>
    </div>
  );
}
