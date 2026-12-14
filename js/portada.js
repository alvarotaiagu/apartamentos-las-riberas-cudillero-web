/* =====================================================================
   Apartamentos Las Riberas · portada.js · «La luz del día» (la portada A, con el cambio de luz; sin faro)
   window.LasRiberas.portada.montar(el, { movimiento, densidad }) → { destruir(), estado }
   - Del sol de AHORA en Cudillero (fórmulas de SunCalc, con altura y acimut) sale todo: los cuatro colores del cielo
     (interpolados por altura), --n (noche), --d (luz dorada rasante, máxima con el sol a 2-3°), --v (ventanas
     encendidas), el resplandor y el sol que asoma tras el tejado. ?hora=noche | dia | amanecer | atardecer |
     AAAA-MM-DDTHH:MM para mirarlo a otra hora.
   - Gesto (§5 bis): arrastrar en horizontal sobre la portada mueve la hora (toda la anchura ≈ 18 h); al soltar sigue
     con inercia y, tras un respiro, vuelve sola y suave a la hora real. touch-action: pan-y (el scroll es de la página).
     Con teclado: el reloj es un deslizador (flechas ±15 min, Re Pág/Av Pág ±1 h, Inicio = hora real).
   - Movimiento reducido: el gesto sigue (es contenido), sin inercia; la vuelta es de golpe. Sobria: sin gesto ni reloj;
     en su lugar, el dato del día (a qué hora sale y se pone el sol).
   - Al bajar, las capas se separan: el titular sube más deprisa que la página y la fachada se queda atrás.
   - El HTML de `el` es el respaldo (mediodía quieto): al destruir se quita todo lo creado.
   ===================================================================== */
(function () {
  'use strict';
  const A = (window.LasRiberas = window.LasRiberas || {});
  const LAT = 43.5773554, LON = -6.2490802, RAD = Math.PI / 180;
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- el sol (altura y acimut), fórmulas de SunCalc (V. Agafonkin, BSD) ---------- */
  function sol(fecha) {
    const d = fecha.valueOf() / 864e5 - 0.5 + 2440588 - 2451545;
    const M = RAD * (357.5291 + 0.98560028 * d);
    const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + RAD * 102.9372 + Math.PI;
    const e = RAD * 23.4397;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    const H = RAD * (280.16 + 360.9856235 * d) - RAD * -LON - ra;
    const phi = RAD * LAT;
    return {
      alt: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD,
      az: Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD,   // 0 = sur, + oeste
    };
  }
  const altSol = (f) => sol(f).alt;
  const nocheDe = (alt) => lim((4 - alt) / 12, 0, 1);   // de +4° (día) a −8° (noche cerrada)

  /* ---------- la hora de la casa (Europe/Madrid), sea cual sea la zona del navegador ---------- */
  const fmt = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fmtDia = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });
  const minDelDia = (f) => { const [hh, mm] = fmt.format(f).split(':').map(Number); return hh * 60 + mm; };
  const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const hmCorto = (m) => { const s = hhmm(m); return s[0] === '0' ? s.slice(1) : s; };

  // salida y puesta del sol del día de `f` (altura −0,833°), buscando de 2 en 2 minutos
  const cacheDia = {};
  function diaDe(f) {
    const clave = fmtDia.format(f);
    if (cacheDia[clave]) return cacheDia[clave];
    const medianoche = new Date(f.valueOf() - minDelDia(f) * 6e4);
    let sale = null, pone = null, antes = sol(medianoche).alt;
    for (let m = 2; m <= 1440; m += 2) {
      const a = sol(new Date(medianoche.valueOf() + m * 6e4)).alt;
      if (antes < -0.833 && a >= -0.833 && sale === null) sale = m;
      if (antes >= -0.833 && a < -0.833) pone = m;
      antes = a;
    }
    return (cacheDia[clave] = { sale: sale ?? 480, pone: pone ?? 1080 });
  }

  /* ---------- el cielo por altura del sol: [alto, medio, bajo, horizonte] ---------- */
  const CIELOS = [
    [-18, ['#08131F', '#0C1B2B', '#12263A', '#1A3049']],
    [-9,  ['#0B1A2A', '#132A42', '#1E3A57', '#2E4A67']],
    [-4,  ['#13263D', '#253F5C', '#4C5F7C', '#A98A86']],
    [1,   ['#1B3452', '#3A5878', '#8F95A6', '#F2BE86']],
    [6,   ['#21405F', '#41678A', '#98B4C6', '#F5D9A6']],
    [16,  ['#23425C', '#3E6684', '#86B4CC', '#CFE6EE']],
    [45,  ['#1F4560', '#3B6B8A', '#7FB6D0', '#CDE8F1']],
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mezcla = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  function cielo(alt) {
    if (alt <= CIELOS[0][0]) return CIELOS[0][1];
    for (let i = 1; i < CIELOS.length; i++) {
      const [a1, c1] = CIELOS[i], [a0, c0] = CIELOS[i - 1];
      if (alt <= a1) { const t = (alt - a0) / (a1 - a0); return c0.map((c, k) => mezcla(c, c1[k], t)); }
    }
    return CIELOS[CIELOS.length - 1][1];
  }

  /* ---------- la hora base: la real, o la pedida en ?hora ---------- */
  function horaPedida() {
    try { return new URLSearchParams(location.search).get('hora'); } catch (e) { return null; }
  }
  function baseDe(pedida) {
    const ahora = new Date();
    if (!pedida) return ahora;
    const mitad = new Date(ahora.valueOf() - minDelDia(ahora) * 6e4);   // medianoche de hoy en la casa
    const a = (m) => new Date(mitad.valueOf() + m * 6e4);
    const dia = diaDe(ahora);
    if (pedida === 'noche') return a(23 * 60 + 30);
    if (pedida === 'dia') return a(13 * 60 + 30);
    if (pedida === 'amanecer') return a(dia.sale + 12);
    if (pedida === 'atardecer') return a(dia.pone - 15);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(pedida)) { const g = new Date(pedida); if (!isNaN(g)) return g; }
    return ahora;
  }

  function montar(el, op) {
    op = op || {};
    const portada = el.closest('.portada') || el;
    const texto = el.querySelector('.portada__texto'), foto = el.querySelector('.portada__foto');
    if (!texto || !foto) return { destruir() {} };
    const sobria = op.densidad === 'sobria';
    const reducido = !op.movimiento && !sobria;   // movimiento reducido: el gesto sigue (es contenido), sin inercia
    const pedida = horaPedida();
    const estado = { offset: 0, vel: 0, arrastre: null, ultimo: 0, raf: 0, n: 0, alt: 0, activo: false };
    const div = (c, h) => { const d = document.createElement('div'); d.className = c; if (h) d.innerHTML = h; return d; };

    /* ---------- el reloj (o, en la sobria, el dato del día): lo crea el JS, el HTML sin JS no lo lleva ---------- */
    let reloj = null, hora, estadoTxt, instr, dia, dato;
    if (sobria) {
      reloj = div('portada__reloj');
      dato = div('portada__dato');
      reloj.appendChild(dato);
    } else {
      reloj = div('portada__reloj',
        '<div class="portada__instr" role="slider" tabindex="0" aria-label="Hora del día en la portada" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="780" aria-valuetext="13:00">'
        + '<span class="portada__hora cifra" aria-hidden="true">--:--</span>'
        + '<span class="portada__dia" aria-hidden="true"><i class="portada__dia-luz"></i><i class="portada__dia-ahora"></i></span>'
        + '<span class="portada__estado" aria-hidden="true">Hora real en Las Riberas</span></div>');
      instr = reloj.firstChild;
      hora = instr.querySelector('.portada__hora'); estadoTxt = instr.querySelector('.portada__estado'); dia = instr.querySelector('.portada__dia');
    }
    el.appendChild(reloj);
    if (!sobria) el.dataset.gesto = '1';

    /* ---------- medir: la fachada siempre por debajo del texto ---------- */
    function medir() {
      const H = el.clientHeight, fotoH = foto.offsetHeight;
      const libre = texto.offsetTop + texto.offsetHeight + 18;                 // donde acaba el texto (sin contar transformaciones)
      const top = Math.max(H - 0.76 * fotoH, libre - 0.385 * fotoH);          // el tejado (38,5 % de la foto) nunca sube al texto
      el.style.setProperty('--foto-top', top.toFixed(1) + 'px');
      el.style.setProperty('--horiz', (top + 0.385 * fotoH).toFixed(1) + 'px');
    }

    /* ---------- pintar una hora ---------- */
    let ultimoTexto = '';
    function pintar() {
      const f = new Date(baseDe(pedida).valueOf() + estado.offset * 6e4);
      const s = sol(f), c = cielo(s.alt), st = el.style;
      c.forEach((v, i) => st.setProperty('--c' + i, v));
      const n = nocheDe(s.alt);
      const d = s.alt > -3 ? lim(1 - Math.abs(s.alt - 2.5) / 9, 0, 1) : 0;    // luz dorada: máxima con el sol a 2,5°
      st.setProperty('--n', n.toFixed(3));
      st.setProperty('--d', d.toFixed(3));
      st.setProperty('--v', lim((n - .35) / .45, 0, 1).toFixed(3));
      st.setProperty('--sol-x', (68 + lim(s.az / 125, -1, 1) * 28).toFixed(2) + '%');   // de 40 % a 96 %: nunca por detrás de los botones, que están a la izquierda
      st.setProperty('--sol-sube', (lim(s.alt + 1.2, 0, 9) * 7).toFixed(1) + 'px');
      st.setProperty('--sol-o', (lim((s.alt + 1.4) / 1.6, 0, 1) * lim((8 - s.alt) / 3, 0, 1)).toFixed(3));
      st.setProperty('--luz-dir', s.az < 0 ? '90deg' : '270deg');            // mañana: luz desde la izquierda; tarde, desde la derecha
      portada.dataset.noche = n >= .5 ? 'si' : 'no';
      estado.n = +n.toFixed(3); estado.alt = +s.alt.toFixed(2);

      if (sobria) {
        const hoy = diaDe(baseDe(pedida));
        const t = `Hoy, en Las Riberas, el sol sale a las <b>${hmCorto(hoy.sale)}</b> y se pone a las <b>${hmCorto(hoy.pone)}</b>.`;
        if (t !== ultimoTexto) { dato.innerHTML = t; ultimoTexto = t; }
        return;
      }
      const m = minDelDia(f), dd = diaDe(f), t = hhmm(m);
      if (hora.textContent !== t) hora.textContent = t;
      dia.style.setProperty('--sale', (dd.sale / 14.4).toFixed(2) + '%');
      dia.style.setProperty('--dura', ((dd.pone - dd.sale) / 14.4).toFixed(2) + '%');
      dia.style.setProperty('--ahora', (m / 14.4).toFixed(2) + '%');
      instr.setAttribute('aria-valuenow', String(m));
      instr.setAttribute('aria-valuetext', t + (estado.offset === 0 ? ', hora real' : ''));
      const txt = estado.arrastre ? 'Arrastrando: así se ve a esta hora' : estado.offset !== 0 ? 'Volviendo a la hora real…' : pedida ? 'Hora pedida en la dirección' : 'Hora real en Las Riberas. Arrastra la portada para cambiarla';
      if (txt !== ultimoTexto) { estadoTxt.textContent = txt; ultimoTexto = txt; }
    }

    /* ---------- el bucle del gesto: solo mientras hay gesto, inercia o vuelta ---------- */
    let t0 = 0;
    function paso(t) {
      const dt = t0 ? Math.min(.05, (t - t0) / 1000) : 0;
      t0 = t;
      if (!estado.arrastre) {
        if (Math.abs(estado.vel) > 2 && !reducido) { estado.offset += estado.vel * dt; estado.vel *= Math.exp(-dt * 2.4); }
        else estado.vel = 0;
        const quieto = (performance.now() - estado.ultimo) / 1000;
        if (estado.vel === 0 && quieto > (reducido ? 4 : 1.8)) {
          estado.offset = reducido ? 0 : estado.offset * Math.exp(-dt * 1.3);
          if (Math.abs(estado.offset) < 1) estado.offset = 0;
        }
      }
      estado.offset = lim(estado.offset, -1080, 1080);
      pintar();
      if (estado.arrastre || estado.vel !== 0 || estado.offset !== 0) estado.raf = requestAnimationFrame(paso);
      else { estado.raf = 0; t0 = 0; estado.activo = false; pintar(); }
    }
    const despertar = () => { estado.ultimo = performance.now(); if (!estado.raf) { t0 = 0; estado.activo = true; estado.raf = requestAnimationFrame(paso); } };

    /* ---------- el gesto ---------- */
    const abajo = (e) => {
      if (e.button > 0 || e.target.closest('a, button')) return;
      estado.arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), activo: false };
    };
    const mueve = (e) => {
      const a = estado.arrastre;
      if (!a || e.pointerId !== a.id) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.activo) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) { if (Math.abs(dy) > 10) estado.arrastre = null; return; }
        a.activo = true;
        try { el.setPointerCapture(e.pointerId); } catch (er) {}
        el.classList.add('es-arrastre');
      }
      const ahora = performance.now(), dtm = Math.max(1, ahora - a.t);
      const dm = dx * (1080 / Math.max(320, el.clientWidth));                 // toda la anchura ≈ 18 h
      estado.offset += dm;
      estado.vel = lim(dm / dtm * 1000, -1800, 1800);                         // minutos por segundo al soltar
      a.x = e.clientX; a.y = e.clientY; a.t = ahora;
      despertar();
    };
    const suelta = (e) => {
      if (!estado.arrastre || e.pointerId !== estado.arrastre.id) return;
      if (performance.now() - estado.arrastre.t > 90) estado.vel = 0;         // si se paró antes de soltar, sin inercia
      estado.arrastre = null; el.classList.remove('es-arrastre');
      despertar();
    };
    const tecla = (e) => {
      const pasos = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 };
      if (e.key in pasos) { estado.offset += pasos[e.key]; estado.vel = 0; }
      else if (e.key === 'Home') { estado.offset = 0; estado.vel = 0; }
      else return;
      e.preventDefault();
      estado.ultimo = performance.now() + 2500;   // con teclado, un poco más de tiempo antes de volver
      if (!estado.raf) { t0 = 0; estado.activo = true; estado.raf = requestAnimationFrame(paso); }
    };
    if (!sobria) {
      el.addEventListener('pointerdown', abajo);
      el.addEventListener('pointermove', mueve);
      el.addEventListener('pointerup', suelta);
      el.addEventListener('pointercancel', suelta);
      instr.addEventListener('keydown', tecla);
    }

    /* ---------- capas que se separan al bajar (solo con movimiento; solo `transform`, y con la portada en pantalla) ---------- */
    const mover = !!op.movimiento && !sobria;
    let rafSep = 0, visible = true, ultimoY = -1, io = null;
    function separar() {
      rafSep = requestAnimationFrame(separar);
      const y = Math.min(scrollY, el.offsetHeight || innerHeight);
      if (y === ultimoY) return;
      ultimoY = y;
      texto.style.transform = `translate3d(0, ${(-y * 0.22).toFixed(1)}px, 0)`;
      foto.style.transform = `translate3d(0, ${(y * 0.1).toFixed(1)}px, 0)`;
    }
    const arrancar = () => { if (mover && !rafSep && visible && !document.hidden) rafSep = requestAnimationFrame(separar); };
    const parar = () => { if (rafSep) cancelAnimationFrame(rafSep); rafSep = 0; };
    const alVer = () => { if (document.hidden) parar(); else arrancar(); };
    if (mover) {
      if ('IntersectionObserver' in window) { io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) arrancar(); else parar(); }); io.observe(el); }
      document.addEventListener('visibilitychange', alVer);
    }

    medir();
    pintar();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { medir(); pintar(); }).catch(() => {});
    const alResize = () => { medir(); ultimoY = -1; };
    document.addEventListener('riberas:resize', alResize);
    const reloj60 = setInterval(() => { if (!estado.raf) pintar(); }, 60000);   // la hora real avanza sola
    arrancar();
    el.dataset.montado = '1';

    return {
      estado,
      destruir() {
        parar();
        if (estado.raf) cancelAnimationFrame(estado.raf);
        clearInterval(reloj60);
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', alVer);
        document.removeEventListener('riberas:resize', alResize);
        el.removeEventListener('pointerdown', abajo);
        el.removeEventListener('pointermove', mueve);
        el.removeEventListener('pointerup', suelta);
        el.removeEventListener('pointercancel', suelta);
        reloj.remove();
        texto.style.transform = ''; foto.style.transform = '';
        ['--foto-top', '--horiz', '--c0', '--c1', '--c2', '--c3', '--n', '--d', '--v', '--sol-x', '--sol-sube', '--sol-o', '--luz-dir'].forEach((v) => el.style.removeProperty(v));
        el.classList.remove('es-arrastre'); delete el.dataset.gesto;
        portada.removeAttribute('data-noche');
        delete el.dataset.montado;
      },
    };
  }

  A.portada = { montar, altSol, nocheDe, sol, diaDe, cielo };
})();
