/**
 * ¿Entre estas dos listas de capas solo cambió la opacidad?
 *
 * Devuelve las capas cuya opacidad cambió, o `null` si cambió cualquier otra
 * cosa (orden, visibilidad, altas o bajas). Arrastrar un deslizador publica una
 * lista nueva por cuadro, y rehacer entonces todo el apilado y el índice de
 * enganche es lo que hacía que el mapa fuera a tirones.
 */
export function opacityOnlyChanges(before, after) {
  if (!before || before.length !== after.length) return null;
  const out = [];
  for (let i = 0; i < after.length; i++) {
    const a = before[i];
    const b = after[i];
    if (a === b) continue;
    if (a.id !== b.id) return null;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (k !== 'opacity' && a[k] !== b[k]) return null;
    }
    if (a.opacity !== b.opacity) out.push(b);
  }
  return out.length ? out : null;
}
