/**
 * Logo StepsTime (charte v1) : fléchette plantée dans une cible, blanche sur carré violet.
 * Même dessin que les icônes de l'application (public/icon-*.png) et l'icône de l'onglet.
 */
export function LogoGlyph({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="13" r="8" />
      <circle cx="11" cy="13" r="4.5" />
      <circle cx="11" cy="13" r="1.25" fill="currentColor" stroke="none" />
      <path d="M11 13 L21 3" />
      <path d="M18.6 5.4 V2.4 M18.6 5.4 H21.6" />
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
