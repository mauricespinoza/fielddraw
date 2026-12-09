/**
 * Mantener la pantalla encendida mientras dura un trabajo largo (una subida).
 *
 * Una página web no puede seguir enviando en segundo plano: al apagarse la
 * pantalla o pasar a otra app, iOS y Android la suspenden y la petición en
 * curso se corta. Lo que sí se puede es que la pantalla no se apague sola:
 * `Screen Wake Lock` (Safari 16.4+, Chrome 84+). El sistema lo suelta cada
 * vez que la página se oculta, así que se vuelve a pedir al volver.
 *
 * Si el navegador no lo ofrece, no pasa nada: el aviso en pantalla sigue
 * diciendo que no se cierre ni se cambie de app.
 */

let sentinel = null;
let wanted = false;

async function acquire() {
  if (!wanted || sentinel || typeof navigator === 'undefined' || !navigator.wakeLock) return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    sentinel = null; // denegado (ahorro de batería, página oculta): se sigue sin él
  }
}

function onVisible() {
  if (document.visibilityState === 'visible') acquire();
}

/** Pide mantener la pantalla encendida hasta `release()`. */
export function keepAwake() {
  if (wanted) return;
  wanted = true;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
  acquire();
}

export function release() {
  wanted = false;
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
  if (sentinel) {
    sentinel.release().catch(() => {});
    sentinel = null;
  }
}
