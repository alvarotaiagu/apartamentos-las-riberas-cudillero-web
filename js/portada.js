/* =====================================================================
   Apartamentos Las Riberas · portada.js · «La casa junto al mar» (la portada A, sin el cambio de luz)
   window.LasRiberas.portada.montar(el, { movimiento, densidad }) → { destruir() }
   - El cielo es FIJO (de día, a cualquier hora): no hay sol, reloj, estrellas, ventanas encendidas ni gesto de arrastrar.
   - medir(): la fachada se coloca siempre por debajo del texto (el tejado, al 38,5 % de la foto, nunca sube hasta él)
     y el horizonte del cielo se alinea con el mar de la foto. Sin JS, el CSS ya la ancla abajo.
   - Con movimiento: al bajar, las capas se separan (el titular sube más deprisa que la página y la fachada se
     queda atrás). Solo `transform`, y solo con la portada en pantalla.
   - El HTML de `el` es el respaldo (la escena quieta): al destruir se quita todo lo puesto.
   ===================================================================== */
(function () {
  'use strict';
  const A = (window.LasRiberas = window.LasRiberas || {});

  function montar(el, op) {
    op = op || {};
    const texto = el.querySelector('.portada__texto'), foto = el.querySelector('.portada__foto');
    if (!texto || !foto) return { destruir() {} };

    function medir() {
      const H = el.clientHeight, fotoH = foto.offsetHeight;
      const libre = texto.offsetTop + texto.offsetHeight + 18;                 // donde acaba el texto (sin contar transformaciones)
      const top = Math.max(H - 0.76 * fotoH, libre - 0.385 * fotoH);          // el tejado nunca sube al texto
      el.style.setProperty('--foto-top', top.toFixed(1) + 'px');
      el.style.setProperty('--horiz', (top + 0.385 * fotoH).toFixed(1) + 'px');
    }
    medir();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir).catch(() => {});
    const alResize = () => medir();
    document.addEventListener('riberas:resize', alResize);

    /* ---------- capas que se separan al bajar (solo con movimiento) ---------- */
    const mover = !!op.movimiento && op.densidad !== 'sobria';
    let raf = 0, visible = true, ultimoY = -1, io = null;
    function separar() {
      raf = requestAnimationFrame(separar);
      const y = Math.min(scrollY, el.offsetHeight || innerHeight);
      if (y === ultimoY) return;
      ultimoY = y;
      texto.style.transform = `translate3d(0, ${(-y * 0.22).toFixed(1)}px, 0)`;
      foto.style.transform = `translate3d(0, ${(y * 0.1).toFixed(1)}px, 0)`;
    }
    const arrancar = () => { if (mover && !raf && visible && !document.hidden) raf = requestAnimationFrame(separar); };
    const parar = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const alVer = () => { if (document.hidden) parar(); else arrancar(); };
    if (mover) {
      if ('IntersectionObserver' in window) { io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) arrancar(); else parar(); }); io.observe(el); }
      document.addEventListener('visibilitychange', alVer);
      arrancar();
    }
    el.dataset.montado = '1';

    return {
      destruir() {
        parar();
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', alVer);
        document.removeEventListener('riberas:resize', alResize);
        texto.style.transform = ''; foto.style.transform = '';
        ['--foto-top', '--horiz'].forEach((v) => el.style.removeProperty(v));
        delete el.dataset.montado;
      },
    };
  }

  A.portada = { montar };
})();
