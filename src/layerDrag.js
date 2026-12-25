/**
 * Mover filas del panel de capas arrastrándolas.
 *
 * Con el dedo o el lápiz hay que mantener apretado un instante: si se mueve
 * antes, el gesto es desplazar el panel, como siempre. Con el ratón no hay esa
 * duda y basta con arrastrar. Los botones y los deslizadores de la fila quedan
 * fuera: cada uno tiene su propio gesto (ver `slider.js`).
 *
 * Este módulo solo sabe de filas y posiciones. Qué significa soltar una capa
 * ahí lo decide `placeLayerItem()` en el store.
 */

/** Lo que hay que mantener apretado, en ms. */
const HOLD = 350;
/** Temblor permitido mientras se mantiene apretado, en px. */
const SLOP = 8;
/** Recorrido con el que el ratón empieza a arrastrar, en px. */
const MOUSE_SLOP = 5;
/** Franja de arriba y abajo del panel que lo desplaza solo, en px. */
const EDGE = 56;

/**
 * Dónde caería lo arrastrado con el puntero a la altura `y`.
 *
 * `rows` son las filas visibles de la sección, de arriba hacia abajo:
 * `{key, root, top, bottom, left, folder, collapsed, self}`. `root` es la clave
 * de su grupo más externo (o la propia), y `self` marca lo que se arrastra.
 *
 * @returns {{ref: string, where: 'before'|'after'|'inside', y: number, left: number}|null}
 */
export function dropTarget(rows, y) {
  const fijas = rows.filter((r) => !r.self);
  if (!fijas.length) return null;
  const primera = rows[0];
  const ultima = rows[rows.length - 1];
  if (y < primera.top) {
    return primera.self ? null : { ref: primera.root, where: 'before', y: primera.top, left: primera.left };
  }
  // Por debajo de la última fila se sale de cualquier grupo: sin esto no habría
  // forma de sacar una capa del grupo que está al final de la lista.
  if (y > ultima.bottom) {
    const f = fijas[fijas.length - 1];
    return { ref: f.root, where: 'after', y: ultima.bottom, left: primera.left };
  }
  // La fila bajo el puntero; en el hueco entre dos, la más cercana.
  let r = rows[0];
  let lejos = Infinity;
  for (const x of rows) {
    const d = y < x.top ? x.top - y : y > x.bottom ? y - x.bottom : 0;
    if (d < lejos) {
      lejos = d;
      r = x;
    }
  }
  if (r.self) return null;
  const t = (y - r.top) / Math.max(1, r.bottom - r.top);
  const antes = { ref: r.key, where: 'before', y: r.top, left: r.left };
  const despues = { ref: r.key, where: 'after', y: r.bottom, left: r.left };
  if (!r.folder) return t < 0.5 ? antes : despues;
  // Una carpeta: el centro es «dentro». Abierta, debajo de su cabecera ya
  // están sus capas, así que el borde inferior también es «dentro».
  if (t < 0.25) return antes;
  if (r.collapsed && t > 0.75) return despues;
  return { ref: r.key, where: 'inside', y: r.bottom, left: r.left };
}

/**
 * @param {object} o
 * @param {HTMLElement} o.panel el que se desplaza
 * @param {(target: Element) => ({key: string, label: string}|null)} o.itemAt
 *   qué fila se agarra desde ese elemento, o null si desde ahí no se arrastra
 * @param {(key: string) => Array} o.rows filas de su sección, con `li` y sin medidas
 * @param {(key: string, ref: string, where: string) => void} o.onDrop
 */
export function wireLayerDrag({ panel, itemAt, rows, onDrop }) {
  let g = null; // gesto en curso

  const limpiar = () => {
    if (!g) return;
    clearTimeout(g.timer);
    cancelAnimationFrame(g.raf);
    if (g.chip) g.chip.remove();
    if (g.line) g.line.remove();
    for (const r of g.rows || []) r.li.classList.remove('layer-dragging', 'layer-drop-in');
    panel.classList.remove('layer-drag-on');
    removeEventListener('keydown', onKey, true);
    g = null;
  };

  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    tragarClic();
    limpiar();
  };

  /** Soltar no es tocar: el clic que sigue no debe encender ni apagar la capa. */
  const tragarClic = () => {
    const parar = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('click', parar, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', parar, { capture: true }), 350);
  };

  const empezar = () => {
    if (!g || g.on) return;
    clearTimeout(g.timer);
    g.on = true;
    g.rows = rows(g.item.key);
    for (const r of g.rows) if (r.self) r.li.classList.add('layer-dragging');
    g.chip = document.createElement('div');
    g.chip.className = 'layer-drag-chip';
    g.chip.textContent = g.item.label;
    g.line = document.createElement('div');
    g.line.className = 'layer-drop-line';
    g.line.hidden = true;
    document.body.append(g.line, g.chip);
    panel.classList.add('layer-drag-on');
    addEventListener('keydown', onKey, true);
    try {
      panel.setPointerCapture(g.id);
    } catch {
      /* el puntero ya se soltó */
    }
    // En Android se siente que la capa quedó agarrada; Safari no lo tiene.
    if (g.type !== 'mouse' && navigator.vibrate) navigator.vibrate(12);
    g.raf = requestAnimationFrame(cuadro);
  };

  const cuadro = () => {
    if (!g || !g.on) return;
    const caja = panel.getBoundingClientRect();
    // Cerca de un borde el panel se desplaza, más rápido cuanto más afuera.
    const arriba = caja.top + EDGE - g.y;
    const abajo = g.y - (caja.bottom - EDGE);
    if (arriba > 0) panel.scrollTop -= Math.min(14, 2 + arriba / 5);
    else if (abajo > 0) panel.scrollTop += Math.min(14, 2 + abajo / 5);

    const medidas = g.rows.map((r) => {
      const b = r.li.getBoundingClientRect();
      return { ...r, top: b.top, bottom: b.bottom, left: b.left, right: b.right };
    });
    // Llevarla fuera del panel y soltar es arrepentirse.
    const fuera = g.x < caja.left - 40 || g.x > caja.right + 40;
    g.drop = fuera ? null : dropTarget(medidas, g.y);

    g.chip.style.transform = `translate(${Math.min(g.x + 14, innerWidth - g.chip.offsetWidth - 8)}px, ${g.y - 46}px)`;
    const dentro = g.drop && g.drop.where === 'inside' ? g.drop.ref : null;
    for (const r of medidas) r.li.classList.toggle('layer-drop-in', r.key === dentro);
    g.line.hidden = !g.drop || !!dentro;
    if (!g.line.hidden) {
      const borde = g.drop.where === 'before' ? g.drop.y - 3 : g.drop.y + 1;
      g.line.style.transform = `translate(${g.drop.left}px, ${borde}px)`;
      g.line.style.width = `${Math.max(...medidas.map((r) => r.right)) - g.drop.left}px`;
    }
    g.raf = requestAnimationFrame(cuadro);
  };

  panel.addEventListener('pointerdown', (e) => {
    if (g || !e.isPrimary || e.button !== 0) return;
    const item = itemAt(e.target);
    if (!item) return;
    g = { id: e.pointerId, type: e.pointerType, item, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false, drop: null, raf: 0, timer: 0 };
    if (e.pointerType !== 'mouse') g.timer = setTimeout(empezar, HOLD);
  });

  addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    g.x = e.clientX;
    g.y = e.clientY;
    if (g.on) return;
    const d = Math.hypot(g.x - g.x0, g.y - g.y0);
    if (g.type === 'mouse') {
      if (d >= MOUSE_SLOP) empezar();
    } else if (d > SLOP) limpiar();
  });

  addEventListener('pointerup', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { on, drop, item } = g;
    if (on) tragarClic();
    limpiar();
    if (on && drop) onDrop(item.key, drop.ref, drop.where);
  });
  addEventListener('pointercancel', (e) => {
    if (g && e.pointerId === g.id) limpiar();
  });

  // Agarrada la capa, el dedo ya no desplaza el panel. El oyente tiene que
  // estar desde antes del toque: Safari no atiende a uno añadido a medio gesto.
  panel.addEventListener(
    'touchmove',
    (e) => {
      if (g && g.on && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  // Mantener apretado abre el menú contextual en Android y con el lápiz.
  panel.addEventListener('contextmenu', (e) => {
    if (g && g.type !== 'mouse') e.preventDefault();
  });
}
