/* Tubería que recorre la página y se "construye" al hacer scroll.
   La punta sigue a ~65 % de la altura de la pantalla; el agua solo corre por
   el tramo ya construido; la ruta pendiente se ve como línea discontinua. */
(() => {
  const ids = ['enfoque', 'nosotros', 'servicios', 'experiencia', 'contacto'];
  const sec = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
  const form = document.getElementById('contact-form');
  if (ids.some((id) => !sec[id]) || !form) return;

  const NS = 'http://www.w3.org/2000/svg';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent?.appendChild(n);
    return n;
  };

  const svg = el('svg', { class: 'pp-svg', 'aria-hidden': 'true' });
  document.body.appendChild(svg);
  const guide = el('path', { class: 'pp-guide' }, svg);
  const casing = el('path', { class: 'pp-casing' }, svg);
  const body = el('path', { class: 'pp-body' }, svg);
  // El agua solo existe en el tramo construido (sin máscara: es mucho más barato de pintar)
  const flow = el('path', { class: 'pp-flow' }, svg);
  const fittings = el('g', { class: 'pp-fittings' }, svg);
  const tipHalo = el('circle', { class: 'pp-tip-halo', r: 15 }, svg); // brillo sin filtro
  const tip = el('circle', { class: 'pp-tip', r: 7 }, svg);

  let segs = [], total = 0, marks = [], lastFlowL = -1;

  // Áreas de servicio: cada tarjeta se desenrolla como lámina cuando la tubería
  // pasa a su altura, una tras otra (01 → 06), y se enrolla al volver a subir.
  const cards = [...document.querySelectorAll('#servicios .service-card')];
  if (!reduce) {
    cards.forEach((c) => {
      c.classList.remove('clip-reveal', 'is-visible', 'done');
      c.classList.add('pp-unroll');
      const deco = document.createElement('span');
      deco.className = 'pp-sheet-deco';
      deco.setAttribute('aria-hidden', 'true');
      deco.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
      c.appendChild(deco);
    });
  }

  // Trazo del agua: el recorrido hasta la longitud construida L
  const flowPath = (L) => {
    if (!segs.length || L <= 0) return '';
    let d = `M${segs[0].x0.toFixed(1)} ${segs[0].y0.toFixed(1)}`;
    for (const s of segs) {
      if (L >= s.at + s.len) { d += ` L${s.x1.toFixed(1)} ${s.y1.toFixed(1)}`; continue; }
      const f = (L - s.at) / s.len;
      d += ` L${(s.x0 + (s.x1 - s.x0) * f).toFixed(1)} ${(s.y0 + (s.y1 - s.y0) * f).toFixed(1)}`;
      break;
    }
    return d;
  };

  // El formulario sigue a la tubería: aparece cuando conecta y se desvanece al
  // volver a subir. Nunca se oculta mientras alguien lo está usando.
  let formShown = false;
  const formInUse = () => form.contains(document.activeElement) || [...form.elements].some((f) =>
    (f.tagName === 'TEXTAREA' || (f.tagName === 'INPUT' && !/^(submit|button|hidden)$/.test(f.type))) && f.value.trim() !== ''
    || (f.tagName === 'SELECT' && f.selectedIndex > 0));
  const setForm = (on) => {
    if (on === formShown || reduce) return;
    if (!on && formInUse()) return;
    formShown = on;
    form.classList.toggle('pp-in', on);
  };
  const showForm = () => setForm(true);
  if (!reduce) {
    form.classList.remove('reveal');
    form.classList.add('pp-await');
    [...form.children].forEach((c, k) => c.style.setProperty('--k', k));
    form.addEventListener('focusin', showForm); // si alguien llega con el teclado
    // Enlaces que llevan directo al contacto: mostrarlo sin esperar
    document.querySelectorAll('a[href="#contacto"]').forEach((a) => a.addEventListener('click', () => setTimeout(showForm, 700)));
  }

  const docTop = (n) => n.getBoundingClientRect().top + window.scrollY;

  const build = () => {
    const W = document.documentElement.clientWidth;
    const H = document.documentElement.scrollHeight;
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const cw = Math.min(1200, W - 40);
    const gutter = (W - cw) / 2;
    const xL = Math.max(10, gutter - 22);
    const xR = W - xL;

    const yE = docTop(sec.enfoque), yS = docTop(sec.servicios), yX = docTop(sec.experiencia), yC = docTop(sec.contacto);
    const fr = form.getBoundingClientRect();
    const head = form.querySelector('h3');
    const hr = head ? head.getBoundingClientRect() : null;
    // Conecta a la altura del título "Envíenos un mensaje"
    const fy = hr ? hr.top + window.scrollY + hr.height / 2 : fr.top + window.scrollY + 60;
    const fx = fr.right + window.scrollX;

    // Recorrido: baja por la izquierda, cruza en cada unión de secciones
    const pts = [
      [xL, yE + 56], [xL, yS], [xR, yS], [xR, yX], [xL, yX], [xL, yC], [xR, yC], [xR, fy], [Math.min(fx + 2, xR), fy],
    ];
    // Si el formulario llega al borde (móvil), termina en un tramo corto hacia dentro
    if (Math.abs(pts[8][0] - xR) < 12) pts[8] = [xR - 26, fy];

    const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L');
    [guide, casing, body].forEach((p) => p.setAttribute('d', d));
    lastFlowL = -1;

    // Tramos con su banda de scroll (los cruces horizontales consumen algo de scroll)
    const vh = window.innerHeight;
    segs = []; total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      segs.push({ x0, y0, x1, y1, len, at: total, horiz: Math.abs(y1 - y0) < 1 });
      total += len;
    }
    let prevEnd = pts[0][1];
    segs.forEach((s, i) => {
      s.start = prevEnd;
      if (s.horiz) s.end = s.start + Math.min(s.len * 0.45, vh * 0.3);
      else {
        const next = segs[i + 1];
        const hNext = next && next.horiz ? Math.min(next.len * 0.45, vh * 0.3) : 0;
        s.end = Math.max(s.start + 1, s.y1 - hNext / 2);
      }
      prevEnd = s.end;
    });

    // Accesorios: codos (nodos), válvulas en los cruces, derivaciones a cada título, válvula final
    fittings.replaceChildren();
    marks = [];
    const addMark = (g, at, title, card) => { marks.push({ g, at, title, card }); fittings.appendChild(g); };

    // Puntos de apertura de las tarjetas: repartidos en orden a lo largo del
    // tramo de la tubería que acompaña a la cuadrícula de servicios.
    const grid = document.querySelector('#servicios .services');
    if (grid && cards.length && !reduce) {
      const gr = grid.getBoundingClientRect();
      const gTop = gr.top + window.scrollY;
      const seg = segs.find((sg) => !sg.horiz && Math.min(sg.y0, sg.y1) <= gTop && Math.max(sg.y0, sg.y1) >= gTop);
      if (seg) {
        // Cada fila se abre cuando la tubería llega a su altura (en orden, sin pasar el tramo)
        const yMax = Math.max(seg.y0, seg.y1) - 10;
        let prevY = -Infinity;
        cards.forEach((c) => {
          const cr = c.getBoundingClientRect();
          const y = Math.min(yMax, Math.max(prevY + 8, cr.top + window.scrollY + Math.min(cr.height * 0.35, 56)));
          prevY = y;
          const g = el('g', { class: 'pp-node pp-card-node' });
          el('circle', { cx: seg.x0, cy: y, r: 4.5 }, g);
          addMark(g, seg.at + Math.abs(y - seg.y0), null, c);
        });
      } else cards.forEach((c) => c.classList.add('pp-open')); // sin tubería: mostrarlas
    }
    segs.forEach((s, i) => {
      if (i > 0) {
        const g = el('g', { class: 'pp-node' });
        el('circle', { cx: s.x0, cy: s.y0, r: 6 }, g);
        addMark(g, s.at);
      }
      if (s.horiz && i < segs.length - 1) {
        const mx = (s.x0 + s.x1) / 2, my = s.y0;
        const g = el('g', { class: 'pp-valve' });
        el('path', { d: `M${mx - 12} ${my - 9} L${mx + 12} ${my + 9} V${my - 9} L${mx - 12} ${my + 9} Z` }, g);
        el('path', { class: 'pp-stem', d: `M${mx} ${my} V${my - 18} M${mx - 8} ${my - 18} H${mx + 8}` }, g);
        addMark(g, s.at + s.len / 2);
      }
    });
    // Derivaciones hacia el título de cada sección: se detienen antes del texto
    // (nunca lo cruzan) y, al llegar, resaltan el título.
    [['nosotros', xL, 1], ['servicios', xR, -1], ['experiencia', xL, 1], ['contacto', xR, -1]].forEach(([id, x, dir]) => {
      const t = sec[id].querySelector('.section-title, .mega-title');
      if (!t) return;
      t.classList.add('pp-target');
      const r = t.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(t);
      const tr = range.getBoundingClientRect(); // límites reales del texto
      const y = r.top + window.scrollY + Math.min(r.height / 2, 30);
      const seg = segs.find((s) => !s.horiz && s.x0 === x && y >= Math.min(s.y0, s.y1) && y <= Math.max(s.y0, s.y1));
      if (!seg) return;
      const limit = dir > 0 ? tr.left + window.scrollX - 14 : tr.right + window.scrollX + 14;
      const end = dir > 0 ? Math.min(x + 30, limit) : Math.max(x - 30, limit);
      const g = el('g', { class: 'pp-branch' });
      if (Math.abs(end - x) >= 10) {
        el('path', { d: `M${x} ${y} H${end - dir * 4}` }, g);
        el('circle', { cx: end, cy: y, r: 4 }, g);
      } else {
        el('circle', { cx: x, cy: y, r: 5 }, g); // sin espacio: solo el nodo sobre la tubería
      }
      addMark(g, seg.at + Math.abs(y - seg.y0), t);
    });
    // Válvula de salida junto al formulario
    const last = segs[segs.length - 1];
    const g = el('g', { class: 'pp-end' });
    el('circle', { class: 'pp-end-halo', cx: last.x1, cy: last.y1, r: 18 }, g); // pulso sin filtro
    el('circle', { cx: last.x1, cy: last.y1, r: 9 }, g);
    el('circle', { class: 'pp-end-core', cx: last.x1, cy: last.y1, r: 3.5 }, g);
    addMark(g, total - 0.5);

    update();
  };

  const update = () => {
    const T = window.scrollY + window.innerHeight * 0.65;
    let L = 0, px = segs[0]?.x0 ?? 0, py = segs[0]?.y0 ?? 0;
    if (reduce) L = total;
    else {
      for (const s of segs) {
        if (T >= s.end) { L = s.at + s.len; px = s.x1; py = s.y1; continue; }
        if (T > s.start) {
          const f = (T - s.start) / (s.end - s.start);
          L = s.at + s.len * f; px = s.x0 + (s.x1 - s.x0) * f; py = s.y0 + (s.y1 - s.y0) * f;
        }
        break;
      }
    }
    if (reduce) { const s = segs[segs.length - 1]; px = s.x1; py = s.y1; }
    const dash = `${L.toFixed(1)} ${(total + 50).toFixed(0)}`;
    body.style.strokeDasharray = dash;
    casing.style.strokeDasharray = dash;
    if (Math.abs(L - lastFlowL) > 0.5) { flow.setAttribute('d', flowPath(L)); lastFlowL = L; }
    const tipOn = L > 1 && L < total - 1;
    [tip, tipHalo].forEach((c) => {
      c.setAttribute('cx', px.toFixed(1));
      c.setAttribute('cy', py.toFixed(1));
      c.classList.toggle('on', tipOn);
    });
    marks.forEach((m) => {
      const on = L >= m.at;
      m.g.classList.toggle('on', on);
      m.title?.classList.toggle('pp-lit', on);
      m.card?.classList.toggle('pp-open', on);
    });
    const reached = L >= total - 1;
    form.classList.toggle('pp-reached', reached);
    if (reached) setForm(true);
    else if (formShown) {
      // margen para que no parpadee justo en el punto de conexión
      const hr = (form.querySelector('h3') || form).getBoundingClientRect();
      if (hr.top > window.innerHeight * 0.78) setForm(false);
    }
  };

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); }
  }, { passive: true });

  let t;
  const rebuild = () => { clearTimeout(t); t = setTimeout(build, 120); };
  window.addEventListener('resize', rebuild);
  window.addEventListener('load', rebuild);
  if ('ResizeObserver' in window) new ResizeObserver(rebuild).observe(document.body);
  document.fonts?.ready.then(rebuild);
  build();
})();
