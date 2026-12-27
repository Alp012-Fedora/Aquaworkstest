/* Tarjeta del gerente: se dibuja como lámina cuando la tubería
   llega a "Atención directa del gerente" e invita a abrir el portafolio. */
(() => {
  const card = document.querySelector('.manager-card.mg');
  if (!card) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const title = document.querySelector('#experiencia .section-title');

  /* ---------- Cifras que cuentan hacia arriba ---------- */
  const counters = [...card.querySelectorAll('[data-mg-count]')];
  const count = () => {
    counters.forEach((el, i) => {
      const target = parseInt(el.dataset.mgCount, 10);
      if (reduce) { el.textContent = target; return; }
      const start = performance.now() + 1100 + i * 150;
      const dur = 1300;
      el.textContent = '0';
      const tick = (t) => {
        const p = Math.min(Math.max((t - start) / dur, 0), 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  };

  /* ---------- Activar: cuando la tubería ilumina el título o la tarjeta entra en vista ---------- */
  let on = false;
  const activate = () => {
    if (on) return;
    on = true;
    card.classList.add('mg-on');
    count();
  };
  if (reduce) { activate(); return; }
  counters.forEach((el) => { el.textContent = '0'; });

  if (title) {
    new MutationObserver(() => { if (title.classList.contains('pp-lit')) activate(); })
      .observe(title, { attributes: true, attributeFilter: ['class'] });
  }
  // Respaldo: si la tarjeta ya está bien dentro de la pantalla
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { activate(); io.disconnect(); } });
  }, { rootMargin: '0px 0px -35% 0px', threshold: 0.2 });
  io.observe(card);

  /* ---------- Brillo y leve paralaje de las láminas con el cursor ---------- */
  const sheets = card.querySelector('.mg-sheets');
  let raf = 0;
  card.addEventListener('pointermove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
      sheets.style.setProperty('--px', `${((x / r.width) - 0.5) * 14}px`);
      sheets.style.setProperty('--py', `${((y / r.height) - 0.5) * 8}px`);
    });
  });
  card.addEventListener('pointerleave', () => {
    sheets.style.setProperty('--px', '0px');
    sheets.style.setProperty('--py', '0px');
  });
})();
