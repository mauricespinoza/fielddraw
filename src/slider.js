/**
 * Deslizadores que siguen al dedo.
 *
 * El `<input type="range">` de Safari en iPhone y iPad solo se arrastra si el
 * dedo cae justo encima del botón, que es más chico que la yema. Si cae un poco
 * al lado, el arrastre no hace nada —o desplaza el panel— y el control recién
 * salta a su sitio al soltar, como si fuera un toque.
 *
 * Aquí el gesto lo lleva un envoltorio: se arrastra desde cualquier punto de la
 * barra, con dedo, lápiz o ratón. El `<input>` sigue siendo el que se ve, el
 * que recibe el foco y el teclado, y el que emite `input` y `change`, así que
 * quien lo use no se entera de nada.
 */

/** Ancho aproximado del botón nativo: su centro no llega a los extremos. */
const THUMB = 16;
/** A menos de esto del botón se lo «agarra», sin que salte bajo el dedo. */
const GRAB = 22;
/** Recorrido horizontal que distingue arrastrar de desplazar el panel. */
const SLOP = 4;

const limits = (input) => {
  const num = (v, def) => (v === '' || !Number.isFinite(Number(v)) ? def : Number(v));
  return { min: num(input.min, 0), max: num(input.max, 100), step: num(input.step, 1) };
};

/** Posición (px desde el borde izquierdo) -> valor, ajustado al paso. */
export function valueAt(x, width, { min, max, step }) {
  const t = Math.min(1, Math.max(0, (x - THUMB / 2) / Math.max(1, width - THUMB)));
  const n = Math.round((t * (max - min)) / step);
  // Sin el redondeo, 0.02 × 27 daría 0.5400000000000001.
  return Math.min(max, Number((min + n * step).toFixed(6)));
}

/** Valor -> centro del botón, en px desde el borde izquierdo. */
export function thumbAt(value, width, { min, max }) {
  return THUMB / 2 + ((value - min) / (max - min || 1)) * (width - THUMB);
}

/** Envuelve un `<input type="range">` y devuelve el envoltorio a colocar. */
export function dragSlider(input) {
  const wrap = document.createElement('span');
  wrap.className = 'drag-slider';
  wrap.appendChild(input);

  let g = null; // gesto en curso

  const emit = (type) => input.dispatchEvent(new Event(type, { bubbles: true }));

  const apply = () => {
    if (!g) return;
    cancelAnimationFrame(g.raf);
    g.raf = 0;
    const v = valueAt(g.x + g.offset - g.left, g.width, g.lim);
    if (v === Number(input.value)) return;
    input.value = String(v);
    emit('input');
  };

  wrap.addEventListener('pointerdown', (e) => {
    if (g || input.disabled || !e.isPrimary || e.button !== 0) return;
    const box = input.getBoundingClientRect();
    const lim = limits(input);
    const desvio = box.left + thumbAt(Number(input.value), box.width, lim) - e.clientX;
    g = {
      id: e.pointerId,
      x0: e.clientX,
      x: e.clientX,
      left: box.left,
      width: box.width,
      lim,
      offset: Math.abs(desvio) <= GRAB ? desvio : 0,
      start: input.value,
      sliding: false,
      raf: 0,
    };
    try {
      wrap.setPointerCapture(e.pointerId);
    } catch {
      /* el puntero ya se soltó */
    }
    // Con el ratón no hay desplazamiento con el que confundirse.
    if (e.pointerType === 'mouse') {
      g.sliding = true;
      input.focus({ preventScroll: true });
      apply();
    }
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    g.x = e.clientX;
    if (!g.sliding) {
      if (Math.abs(g.x - g.x0) < SLOP) return;
      g.sliding = true;
    }
    // Una vez por cuadro: el lápiz manda hasta 240 posiciones por segundo.
    if (!g.raf) g.raf = requestAnimationFrame(apply);
  });

  const end = (e) => {
    if (!g || e.pointerId !== g.id) return;
    // Un toque sin arrastre lleva el valor a ese punto. Si lo canceló el
    // navegador para desplazar el panel, no se toca nada.
    if (g.sliding || e.type === 'pointerup') apply();
    cancelAnimationFrame(g.raf);
    const cambio = input.value !== g.start;
    g = null;
    if (cambio) emit('change');
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);

  // `touch-action: pan-y` deja desplazar el panel empezando sobre la barra;
  // pero una vez que se está deslizando, Safari no debe quedarse el gesto
  // porque el dedo se desvíe hacia arriba o abajo.
  wrap.addEventListener(
    'touchmove',
    (e) => {
      if (g && g.sliding && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );

  return wrap;
}

/** Pone el envoltorio a todos los deslizadores escritos en el HTML. */
export function wireSliders(root = document) {
  for (const input of root.querySelectorAll('input[type="range"]')) {
    if (input.closest('.drag-slider')) continue;
    const hueco = document.createComment('');
    input.replaceWith(hueco);
    hueco.replaceWith(dragSlider(input));
  }
}
