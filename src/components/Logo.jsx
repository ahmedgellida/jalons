/**
 * Logo Time-Out (charte v1) : chronomètre en pause, blanc sur carré violet.
 * Même dessin que les icônes de l'application (public/icon-*.png) et l'icône de l'onglet.
 */
export function LogoGlyph({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 6 V3.5" />
      <path d="M9.5 3 H14.5" />
      <path d="M18 7.6 L19.6 6" />
      <path d="M10 11 V16" />
      <path d="M14 11 V16" />
    </svg>
  );
}

export default function LogoMark({ size = 'h-8 w-8', glyph = 'h-[18px] w-[18px]' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#6F61EA] to-[#4839C8] text-white shadow-sm shadow-indigo-600/30 ${size}`}>
      <LogoGlyph className={glyph} />
    </span>
  );
}
