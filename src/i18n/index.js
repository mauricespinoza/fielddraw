/** El idioma de FieldDraw: se escribe en inglés y se traduce al español. */
import { createI18n, preferredLang } from './i18n.js';

const i18n =
  typeof document === 'undefined'
    ? null // pruebas en Node
    : createI18n({
        source: 'en',
        load: () => import('./es.js').then((m) => m.default),
        skip: '.maplibregl-ctrl-attrib, .brand',
      });

/** Para texto que no pasa por el DOM; el del DOM se traduce solo. */
export const t = (s) => (i18n ? i18n.t(s) : s);
export const observe = (root) => i18n?.observe(root);
export const translate = (root) => (i18n ? i18n.translate(root) : root);

/** Conecta `[data-lang]` y `[data-lang-toggle]` y aplica el idioma preferido. */
export function initLang(onError) {
  const buttons = document.querySelectorAll('[data-lang]');
  const toggle = document.querySelector('[data-lang-toggle]');
  const mark = () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === i18n.lang)));
    if (!toggle) return;
    toggle.textContent = i18n.lang.toUpperCase();
    toggle.title = toggle.ariaLabel = i18n.lang === 'es' ? 'Switch to English' : 'Cambiar a español';
  };
  const set = (lang, opts) => i18n.setLang(lang, opts).then(mark, onError);
  buttons.forEach((b) => b.addEventListener('click', () => set(b.dataset.lang)));
  toggle?.addEventListener('click', () => set(i18n.lang === 'es' ? 'en' : 'es'));
  mark();
  return set(preferredLang(), { save: false });
}
