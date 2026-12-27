/* Portafolio — visor de imágenes y contador */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Contador "20+ años" ---------- */
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = parseInt(el.dataset.count, 10);
    if (reduceMotion || !target) return;
    el.textContent = '0';
    let done = false;
    const run = () => {
      if (done) return;
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight - 40 || r.bottom < 0) return;
      done = true;
      const start = performance.now();
      const dur = 1600;
      const tick = (t) => {
        const p = Math.min((t - start) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    window.addEventListener('scroll', run, { passive: true });
    window.addEventListener('load', run);
    setTimeout(run, 400);
  });

  /* ---------- Habilidades y software: filas que se desenrollan en orden ----------
     Igual que Áreas de servicio en la página principal, pero sin tubería:
     cada fila se abre cuando llega a la altura donde estaría la punta
     (65 % de la pantalla) y se enrolla al volver a subir. */
  const skills = [...document.querySelectorAll('.pf-skills .service-card')];
  if (skills.length && !reduceMotion) {
    const doneTimers = new WeakMap();
    skills.forEach((c) => {
      c.classList.remove('clip-reveal', 'is-visible', 'done');
      c.classList.add('pp-unroll');
      const deco = document.createElement('span');
      deco.className = 'pp-sheet-deco';
      deco.setAttribute('aria-hidden', 'true');
      deco.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
      c.appendChild(deco);
    });
    const setOpen = (c, on) => {
      if (c.classList.contains('pp-open') === on) return;
      c.classList.toggle('pp-open', on);
      clearTimeout(doneTimers.get(c));
      if (on) doneTimers.set(c, setTimeout(() => c.classList.add('done'), 1300)); // hover del logo, tras la entrada
      else c.classList.remove('done');
    };
    const checkSkills = () => {
      const mark = window.innerHeight * 0.65;
      skills.forEach((c) => {
        const r = c.getBoundingClientRect();
        setOpen(c, r.top + Math.min(r.height * 0.35, 56) <= mark);
      });
    };
    let skillTick = false;
    window.addEventListener('scroll', () => {
      if (!skillTick) { skillTick = true; requestAnimationFrame(() => { skillTick = false; checkSkills(); }); }
    }, { passive: true });
    window.addEventListener('resize', checkSkills);
    window.addEventListener('load', checkSkills);
    checkSkills();
  }

  /* ---------- Visor de imágenes ---------- */
  const lb = document.getElementById('lightbox');
  const shots = [...document.querySelectorAll('.pf-shot')];
  if (!lb || !shots.length || typeof lb.showModal !== 'function') return;

  const img = lb.querySelector('.lb-img');
  const count = lb.querySelector('.lb-count');
  const text = lb.querySelector('.lb-text');
  let index = 0;

  const show = (i, animate = true) => {
    index = (i + shots.length) % shots.length;
    const src = shots[index].querySelector('img');
    const apply = () => {
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      count.textContent = `${index + 1} / ${shots.length}`;
      text.textContent = shots[index].dataset.caption || src.alt;
      img.classList.remove('switching');
    };
    if (animate && lb.open && !reduceMotion) {
      img.classList.add('switching');
      setTimeout(apply, 200);
    } else apply();
  };

  shots.forEach((btn, i) => {
    btn.setAttribute('aria-label', `Ampliar imagen: ${btn.dataset.caption || ''}`);
    btn.addEventListener('click', () => {
      show(i, false);
      lb.showModal();
      document.body.classList.add('dialog-open');
      window.aquaLenis?.stop();
    });
  });

  lb.addEventListener('click', (e) => {
    const action = e.target.closest('[data-lb]')?.dataset.lb;
    if (action === 'close') lb.close();
    else if (action === 'prev') show(index - 1);
    else if (action === 'next') show(index + 1);
    else if (e.target === lb) lb.close(); // clic en el fondo
  });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });
  lb.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    window.aquaLenis?.start();
    shots[index]?.focus({ preventScroll: true });
  });

  // Deslizar con el dedo en móviles
  let touchX = null;
  lb.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });
})();
