// Polices de la charte, intégrées à l'application (hors ligne, sans service externe) :
// Inter pour le texte, Plus Jakarta Sans pour les titres. Jeu « latin » seulement (français compris).
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import jakarta from '@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2?url';

const face = (family, src) =>
  `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:200 900;src:url(${src}) format('woff2-variations'),url(${src}) format('woff2');}`;

const style = document.createElement('style');
style.id = 'stepstime-fonts';
style.textContent = face('Inter Variable', inter) + face('Plus Jakarta Sans Variable', jakarta);
document.head.appendChild(style);
