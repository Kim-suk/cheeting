export default function SocialIconButton({ label, brand, icon, onClick, disabled = false }) {
  return (
    <button
      className={`social-icon-button ${brand}`}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <span className="social-icon-glyph" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}
