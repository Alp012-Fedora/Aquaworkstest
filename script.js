/* AQUAWORK, SRL — interacciones y transiciones */
(() => {
  const root = document.documentElement;
  const header = document.getElementById('header');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const headerOffset = () => -(header.offsetHeight - 4);

  /* ---------- Desplazamiento suave (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    window.aquaLenis = lenis; // lo usa portafolio.js para pausar el scroll en el visor
  }
  const scrollToTarget = (target) => {
    if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : headerOffset(), duration: 1.4 });
    else if (target === 0) window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      // Cerrar el menú móvil (y reactivar el scroll) antes de desplazarse
      root.classList.remove('menu-open');
      document.body.style.overflow = '';
      if (lenis) lenis.start();
      requestAnimationFrame(() => scrollToTarget(id === '#inicio' ? 0 : target));
      history.replaceState(null, '', id);
    });
  });

  /* ---------- Dividir texto en palabras y letras ---------- */
  document.querySelectorAll('.split').forEach((el) => {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    if (!el.closest('[aria-label]')) el.setAttribute('aria-label', text);
    el.style.setProperty('--sd', el.dataset.splitDelay || 0);
    el.textContent = '';
    let c = 0;
    text.split(' ').forEach((word, wi, arr) => {
      const w = document.createElement('span');
      w.className = 'word';
      w.setAttribute('aria-hidden', 'true');
      [...word].forEach((ch) => {
        const span = document.createElement('span');
        span.className = 'char';
        span.textContent = ch;
        span.style.setProperty('--c', c++);
        w.appendChild(span);
      });
      el.appendChild(w);
      if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  /* ---------- Declaración: palabras que se iluminan con el scroll ---------- */
  const statement = document.querySelector('[data-scrub]');
  let statementWords = [];
  if (statement) {
    const wrapWords = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const span = document.createElement('span');
            span.className = 'sw';
            span.textContent = part;
            frag.appendChild(span);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) wrapWords(child);
      });
    };
    wrapWords(statement);
    statementWords = [...statement.querySelectorAll('.sw')];
  }
  const updateStatement = () => {
    if (!statementWords.length) return;
    if (reduceMotion) { statementWords.forEach((w) => w.classList.add('lit')); return; }
    const r = statement.getBoundingClientRect();
    const vh = window.innerHeight;
    // 0 cuando el texto entra por abajo, 1 cuando llega al 35 % superior
    const p = Math.min(Math.max((vh * 0.9 - r.top) / (vh * 0.9 - vh * 0.35 + r.height * 0.4), 0), 1);
    const n = Math.round(p * statementWords.length);
    statementWords.forEach((w, i) => w.classList.toggle('lit', i < n));
  };

  /* ---------- Texto gigante del footer ---------- */
  // Se desplaza continuamente de derecha a izquierda; al hacer scroll acelera
  // (y al subir cambia de sentido por un momento). Dos copias del texto
  // permiten un bucle sin cortes.
  const marquee = document.querySelector('[data-marquee]');
  let lastScrollY = window.scrollY;
  let scrollBoost = 0;
  const updateMarquee = () => {
    const y = window.scrollY;
    scrollBoost += (y - lastScrollY) * 0.6;
    scrollBoost = Math.max(-900, Math.min(900, scrollBoost));
    lastScrollY = y;
  };
  if (marquee && !reduceMotion) {
    const BASE_SPEED = 70; // px por segundo
    let offset = 0, last = 0, onScreen = false, running = false;
    const step = (t) => {
      if (!onScreen || document.hidden) { running = false; return; }
      const dt = Math.min((t - (last || t)) / 1000, 0.05);
      last = t;
      const half = marquee.scrollWidth / 2;
      offset -= (BASE_SPEED + scrollBoost) * dt;
      scrollBoost *= 0.92; // el impulso del scroll se desvanece suavemente
      if (half > 0) {
        if (offset <= -half) offset += half;
        if (offset > 0) offset -= half;
      }
      marquee.style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0)`;
      requestAnimationFrame(step);
    };
    const run = () => { if (!running && onScreen && !document.hidden) { running = true; last = 0; requestAnimationFrame(step); } };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); }, { rootMargin: '100px 0px' })
      .observe(marquee.parentElement);
    document.addEventListener('visibilitychange', run);
  }

  /* ---------- Intro de carga ---------- */
  const startIntro = () => requestAnimationFrame(() => root.classList.add('loaded'));
  if (document.readyState === 'complete') startIntro();
  else window.addEventListener('load', startIntro);
  // Por si la carga de fuentes/imágenes tarda: mostrar el contenido igual
  setTimeout(() => root.classList.add('loaded'), 1200);

  /* ---------- Año del footer ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Menú móvil ---------- */
  const toggle = document.getElementById('menu-toggle');
  const setMenu = (open) => {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  document.querySelectorAll('.main-nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ---------- Scroll: header, progreso, volver arriba, parallax ---------- */
  const progress = document.querySelector('.scroll-progress span');
  const backTop = document.getElementById('back-to-top');
  const parallaxEls = reduceMotion ? [] : [...document.querySelectorAll('[data-parallax]')];
  let ticking = false;

  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    header.classList.toggle('scrolled', y > 40);
    progress.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
    backTop.classList.toggle('show', y > window.innerHeight * 0.8);
    if (y < window.innerHeight) {
      parallaxEls.forEach((el) => { el.style.transform = `translate3d(0, ${y * parseFloat(el.dataset.parallax)}px, 0)`; });
    }
    updateStatement();
    updateMarquee();
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  backTop.addEventListener('click', () => scrollToTarget(0));
  window.addEventListener('resize', onScroll);

  /* ---------- Revelado al hacer scroll ---------- */
  const revealTargets = document.querySelectorAll('.reveal, .split-scroll, .clip-reveal, .bp-art');
  if (!reduceMotion) {
    // Se comprueba por posición (no con IntersectionObserver) porque los elementos
    // ocultos con clip-path no se detectan como visibles.
    let pending = [...revealTargets];
    const doneTimers = new WeakMap();
    const checkReveals = () => {
      if (!pending.length) return;
      const limit = window.innerHeight - 60;
      pending = pending.filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.top > limit || r.bottom < 0) return true;
        el.classList.add('is-visible');
        // Quitar el retraso escalonado después de aparecer para que el hover responda al instante
        const base = el.classList.contains('clip-reveal') ? 1500 : 900;
        const delay = (parseFloat(getComputedStyle(el).getPropertyValue('--i')) || 0) * 110 + base;
        doneTimers.set(el, setTimeout(() => el.classList.add('done'), delay));
        return false;
      });
    };

    // Zonas con [data-scroll-replay]: al volver a subir se desvanecen y se reinician;
    // al bajar de nuevo, la animación de entrada se repite.
    const replayZones = [...document.querySelectorAll('[data-scroll-replay]')].map((zone) => ({
      zone, out: false, seen: false, timer: 0,
      items: [...zone.querySelectorAll('.reveal, .split-scroll, .clip-reveal, .bp-art')],
    }));
    const checkReplay = () => {
      const vh = window.innerHeight;
      replayZones.forEach((z) => {
        if (!z.seen) {
          if (!z.items.some((el) => el.classList.contains('is-visible'))) return;
          z.seen = true;
        }
        const top = z.zone.getBoundingClientRect().top;
        if (!z.out && top > vh * 0.78) {
          z.out = true;
          z.zone.classList.add('replay-out');
          clearTimeout(z.timer);
          z.timer = setTimeout(() => {
            z.items.forEach((el) => {
              clearTimeout(doneTimers.get(el));
              el.classList.remove('is-visible', 'done');
              if (!pending.includes(el)) pending.push(el);
            });
          }, 700);
        } else if (z.out && top < vh * 0.72) {
          z.out = false;
          clearTimeout(z.timer);
          z.zone.classList.remove('replay-out');
          checkReveals();
        }
      });
    };
    let revealTick = false;
    window.addEventListener('scroll', () => {
      if (!revealTick) { revealTick = true; requestAnimationFrame(() => { checkReplay(); checkReveals(); revealTick = false; }); }
    }, { passive: true });
    window.addEventListener('resize', checkReveals);
    window.addEventListener('load', checkReveals);
    checkReveals();
    setTimeout(checkReveals, 300);
  } else {
    revealTargets.forEach((el) => el.classList.add('is-visible', 'done'));
  }

  /* ---------- Scroll-spy + indicador del menú ---------- */
  const links = [...document.querySelectorAll('.nav-link')];
  const indicator = document.querySelector('.nav-indicator');
  // Solo enlaces internos de esta página (#seccion); los que van a otra página se ignoran
  const spyLinks = links.filter((l) => (l.getAttribute('href') || '').startsWith('#'));
  const sections = spyLinks.map((l) => document.querySelector(l.getAttribute('href'))).filter(Boolean);

  const moveIndicator = (link) => {
    if (!link || !indicator || window.innerWidth <= 900) return;
    const navBox = link.closest('.main-nav').getBoundingClientRect();
    const box = link.getBoundingClientRect();
    indicator.style.width = `${box.width - 24}px`;
    indicator.style.transform = `translateX(${box.left - navBox.left + 12}px)`;
    indicator.style.opacity = '1';
  };
  const setActive = (id) => {
    spyLinks.forEach((l) => {
      const on = l.getAttribute('href') === `#${id}`;
      l.classList.toggle('active', on);
      if (on) { l.setAttribute('aria-current', 'true'); moveIndicator(l); } else l.removeAttribute('aria-current');
    });
  };
  const spy = () => {
    if (!sections.length) { moveIndicator(document.querySelector('.nav-link.active')); return; }
    const mark = window.scrollY + window.innerHeight * 0.35;
    let current = null; // ninguno activo hasta llegar a la primera sección del menú
    sections.forEach((s) => { if (s.offsetTop <= mark) current = s.id; });
    if (!current && indicator) indicator.style.opacity = '0';
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1].id;
    setActive(current);
  };
  let spyTick = false;
  window.addEventListener('scroll', () => {
    if (!spyTick) { spyTick = true; requestAnimationFrame(() => { spyTick = false; spy(); }); }
  }, { passive: true });
  window.addEventListener('resize', spy);
  window.addEventListener('load', spy);
  if (document.fonts) document.fonts.ready.then(spy);
  spy();

  /* ---------- Copiar al portapapeles ---------- */
  const toast = document.getElementById('toast');
  let toastTimer;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  };
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        showToast('Copiado');
      } catch {
        showToast('No se pudo copiar');
      }
    });
  });

  /* ---------- Selector de servicio de correo ---------- */
  const DEFAULT_EMAIL = 'luis@aquaworking.com';
  // Las solicitudes del formulario «Envíenos un mensaje» llegan a este correo
  const FORM_EMAIL = 'ing.luisjoselopez@gmail.com';
  const dialog = document.getElementById('mail-dialog');
  let openMailChooser = ({ to = DEFAULT_EMAIL, subject = '', body = '' } = {}) => {
    const params = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
    window.location.href = `mailto:${to}${params ? `?${params}` : ''}`;
  };
  let formSent = () => {};

  if (dialog) {
    const optGmail = document.getElementById('mail-gmail');
    const optOutlook = document.getElementById('mail-outlook');
    const optApp = document.getElementById('mail-app');
    const optCopy = document.getElementById('mail-copy');
    const copyLabel = document.getElementById('mail-copy-label');
    const toLabel = dialog.querySelector('.mail-dialog-to strong');
    let pendingFromForm = false;
    let currentTo = DEFAULT_EMAIL;

    openMailChooser = ({ to = DEFAULT_EMAIL, subject = '', body = '', fromForm = false } = {}) => {
      currentTo = to;
      const s = encodeURIComponent(subject);
      const b = encodeURIComponent(body);
      optGmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}${subject ? `&su=${s}` : ''}${body ? `&body=${b}` : ''}`;
      optOutlook.href = `https://outlook.live.com/mail/0/deeplink/compose?to=${to}${subject ? `&subject=${s}` : ''}${body ? `&body=${b}` : ''}`;
      const params = [subject && `subject=${s}`, body && `body=${b}`].filter(Boolean).join('&');
      optApp.href = `mailto:${to}${params ? `?${params}` : ''}`;
      pendingFromForm = fromForm;
      if (toLabel) toLabel.textContent = to;
      copyLabel.textContent = fromForm ? 'Copiar mensaje' : 'Copiar dirección';
      optCopy.dataset.text = fromForm ? `Para: ${to}\nAsunto: ${subject}\n\n${body}` : to;

      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
        document.body.classList.add('dialog-open');
        if (lenis) lenis.stop();
      } else {
        window.location.href = optApp.href; // navegadores muy antiguos
      }
    };

    const closeMailChooser = () => { if (dialog.open) dialog.close(); };
    dialog.addEventListener('close', () => {
      document.body.classList.remove('dialog-open');
      if (lenis) lenis.start();
    });
    dialog.querySelector('[data-close]').addEventListener('click', closeMailChooser);
    // Cerrar al hacer clic fuera del cuadro
    dialog.addEventListener('click', (e) => {
      const r = dialog.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside && e.target === dialog) closeMailChooser();
    });

    const chosen = (msg) => {
      closeMailChooser();
      showToast(msg);
      if (pendingFromForm) { formSent(); pendingFromForm = false; }
    };
    optGmail.addEventListener('click', () => chosen('Abriendo Gmail…'));
    optOutlook.addEventListener('click', () => chosen('Abriendo Outlook…'));
    optApp.addEventListener('click', () => chosen('Abriendo su aplicación de correo…'));
    optCopy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(optCopy.dataset.text);
        chosen(pendingFromForm ? 'Mensaje copiado. Péguelo en un correo a ' + currentTo : 'Correo copiado');
      } catch {
        showToast('No se pudo copiar');
      }
    });
  }

  // data-email-chooser="correo@..." permite indicar otro destinatario
  document.querySelectorAll('[data-email-chooser]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openMailChooser({ to: link.dataset.emailChooser || DEFAULT_EMAIL });
    });
  });

  /* ---------- Formulario (mailto) ---------- */
  const form = document.getElementById('contact-form');
  if (form) {
    const select = form.querySelector('select');
    select.addEventListener('change', () => select.classList.toggle('has-value', !!select.value));

    const messages = {
      required: 'Este campo es obligatorio',
      email: 'Ingrese un correo válido',
      tel: 'Ingrese un teléfono válido',
    };
    const validateField = (el) => {
      const field = el.closest('.field');
      const error = field.querySelector('.field-error');
      let msg = '';
      const value = el.value.trim();
      if (el.required && !value) msg = messages.required;
      else if (el.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) msg = messages.email;
      else if (el.type === 'tel' && value && !/^[\d\s()+\-.]{7,}$/.test(value)) msg = messages.tel;
      field.classList.toggle('invalid', !!msg);
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      error.textContent = msg;
      return !msg;
    };
    const fields = [...form.querySelectorAll('input, select, textarea')];
    fields.forEach((el) => {
      el.addEventListener('blur', () => validateField(el));
      el.addEventListener('input', () => { if (el.closest('.field').classList.contains('invalid')) validateField(el); });
    });

    const submitBtn = form.querySelector('.btn-submit');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const valid = fields.map(validateField).every(Boolean);
      if (!valid) {
        form.querySelector('.invalid input, .invalid select, .invalid textarea')?.focus();
        return;
      }
      const data = Object.fromEntries(new FormData(form));
      const subject = `Solicitud de información – ${data.servicio}`;
      const body = [
        `Nombre: ${data.nombre}`,
        `Correo: ${data.correo}`,
        data.telefono ? `Teléfono: ${data.telefono}` : null,
        `Tipo de servicio: ${data.servicio}`,
        '',
        data.mensaje,
      ].filter((l) => l !== null).join('\n');

      submitBtn.classList.add('loading');
      submitBtn.disabled = true;
      setTimeout(() => {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        openMailChooser({ to: FORM_EMAIL, subject, body, fromForm: true });
      }, 500);
    });

    formSent = () => {
      submitBtn.classList.add('success');
      submitBtn.disabled = true;
      setTimeout(() => {
        submitBtn.classList.remove('success');
        submitBtn.disabled = false;
        form.reset();
        select.classList.remove('has-value');
      }, 2600);
    };
  }

  /* ---------- Brillo que sigue al cursor en las tarjetas ---------- */
  document.querySelectorAll('.service-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* ---------- Nube de partículas del hero (gotas de agua) ---------- */
  const canvas = document.getElementById('hero-particles');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const hero = canvas.closest('.hero');
    const anchor = hero.querySelector('[data-particles-anchor], .hero-logo-tile');
    const COLORS = ['#9FE3E7', '#4597D9', '#FFFFFF', '#079DA5', '#7FB8F0'];
    let W = 0, H = 0, DPR = 1, cx = 0, cy = 0, R = 200;
    let points = [];
    let rotY = 0, rotX = -0.25, tiltX = 0, tiltY = 0, targetTX = 0, targetTY = 0;
    let running = false, visible = true, last = 0;

    const build = () => {
      const count = window.innerWidth < 640 ? 200 : 380;
      points = Array.from({ length: count }, (_, i) => {
        // Distribución en esfera (espiral de Fibonacci) con ruido para que parezca una nube
        const y = 1 - (i / (count - 1)) * 2;
        const rad = Math.sqrt(1 - y * y);
        const th = i * 2.399963;
        const k = 0.7 + Math.pow(Math.random(), 0.6) * 0.45;
        return {
          x: Math.cos(th) * rad * k, y: y * k, z: Math.sin(th) * rad * k,
          s: 0.9 + Math.random() * 1.9,
          c: COLORS[(Math.random() * COLORS.length) | 0],
          ph: Math.random() * Math.PI * 2,
          glow: Math.random() < 0.08,
        };
      });
    };
    const resize = () => {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const hr = hero.getBoundingClientRect();
      const ar = anchor.getBoundingClientRect();
      cx = ar.left - hr.left + ar.width / 2;
      cy = ar.top - hr.top + ar.height / 2 - parallaxY();
      R = Math.min(Math.max(ar.width * 1.05, 130), W * 0.4, 300);
    };
    const parallaxY = () => (reduceMotion ? 0 : Math.min(window.scrollY, window.innerHeight) * 0.12);
    const draw = (t) => {
      ctx.clearRect(0, 0, W, H);
      const ccy = cy + parallaxY();
      tiltX += (targetTX - tiltX) * 0.05;
      tiltY += (targetTY - tiltY) * 0.05;
      const ay = rotY + tiltY, ax = rotX + tiltX;
      const cosY = Math.cos(ay), sinY = Math.sin(ay), cosX = Math.cos(ax), sinX = Math.sin(ax);
      const proj = [];
      for (const p of points) {
        const breathe = 1 + Math.sin(t * 0.0012 + p.ph) * 0.035;
        let x = p.x * breathe, y = p.y * breathe, z = p.z * breathe;
        const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
        const y1 = y * cosX - z1 * sinX, z2 = y * sinX + z1 * cosX;
        const persp = 2.4 / (2.4 + z2);
        proj.push({ x: cx + x1 * R * persp, y: ccy + y1 * R * persp, z: z2, p, persp });
      }
      // Líneas entre gotas cercanas (red de tuberías)
      ctx.lineWidth = 0.6;
      const maxD = R * 0.24, maxD2 = maxD * maxD;
      for (let i = 0; i < proj.length; i++) {
        const a = proj[i];
        if (a.z < -0.2) continue;
        for (let j = i + 1; j < proj.length; j++) {
          const b = proj[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 < maxD2) {
            ctx.strokeStyle = `rgba(159, 227, 231, ${(1 - d2 / maxD2) * 0.4 * (a.z + 1.2) / 2.2})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      proj.sort((a, b) => a.z - b.z);
      for (const q of proj) {
        const depth = (q.z + 1.2) / 2.4;
        const r = q.p.s * q.persp * (q.p.glow ? 2.2 : 1);
        ctx.globalAlpha = 0.35 + depth * 0.65;
        if (q.p.glow) {
          const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 6);
          g.addColorStop(0, 'rgba(159, 227, 231, .55)');
          g.addColorStop(1, 'rgba(159, 227, 231, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(q.x, q.y, r * 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = q.p.c;
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (t) => {
      if (!running) return;
      const dt = Math.min(t - (last || t), 50); last = t;
      rotY += dt * 0.00012;
      draw(t);
      requestAnimationFrame(loop);
    };
    const start = () => { if (!running && visible && !document.hidden) { running = true; last = 0; requestAnimationFrame(loop); } };
    const stop = () => { running = false; };

    build(); resize();
    if (reduceMotion) draw(0);
    else {
      start();
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
      document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        targetTY = ((e.clientX - r.left) / r.width - 0.5) * 0.9;
        targetTX = -((e.clientY - r.top) / r.height - 0.5) * 0.6;
      });
      hero.addEventListener('pointerleave', () => { targetTX = 0; targetTY = 0; });
    }
    let rT;
    window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { resize(); if (reduceMotion) draw(0); }, 150); });
    window.addEventListener('load', () => { resize(); if (reduceMotion) draw(0); });
  }
  /* ---------- Láminas tipo plano (Nosotros) ---------- */
  const bpDialog = document.getElementById('bp-dialog');
  const bpTriggers = [...document.querySelectorAll('.pillar-trigger')];
  if (bpDialog && bpTriggers.length && typeof bpDialog.showModal === 'function') {
    const pages = [...bpDialog.querySelectorAll('.bp-sheet-page')];
    const sheet = bpDialog.querySelector('.bp-sheet');
    const tbArea = bpDialog.querySelector('.bp-tb-area');
    const tbNum = bpDialog.querySelector('.bp-tb-num');
    let current = 0, opener = null, closing = false;
    const pad = (n) => String(n).padStart(2, '0');

    const showPage = (i) => {
      current = (i + pages.length) % pages.length;
      pages.forEach((pg, k) => { pg.hidden = k !== current; pg.classList.remove('drawn'); });
      tbArea.textContent = pages[current].dataset.title;
      tbNum.textContent = `${pad(current + 1)} / ${pad(pages.length)}`;
      requestAnimationFrame(() => requestAnimationFrame(() => pages[current].classList.add('drawn')));
    };
    const openSheet = (i, btn) => {
      opener = btn;
      closing = false;
      sheet.classList.remove('unrolled');
      showPage(i);
      bpDialog.showModal();
      document.body.classList.add('dialog-open');
      window.aquaLenis?.stop();
      requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('unrolled')));
    };
    const closeSheet = () => {
      if (closing || !bpDialog.open) return;
      closing = true;
      bpDialog.classList.add('closing');
      setTimeout(() => { bpDialog.close(); bpDialog.classList.remove('closing'); }, reduceMotion ? 0 : 320);
    };

    bpTriggers.forEach((btn) => btn.addEventListener('click', () => openSheet(+btn.dataset.sheet, btn)));
    bpDialog.addEventListener('click', (e) => {
      const act = e.target.closest('[data-bp]')?.dataset.bp;
      if (act === 'close') closeSheet();
      else if (act === 'prev') showPage(current - 1);
      else if (act === 'next') showPage(current + 1);
      else if (e.target === bpDialog) closeSheet(); // clic fuera de la lámina
    });
    bpDialog.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
    bpDialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') showPage(current + 1);
      if (e.key === 'ArrowLeft') showPage(current - 1);
    });
    bpDialog.addEventListener('close', () => {
      sheet.classList.remove('unrolled');
      document.body.classList.remove('dialog-open');
      window.aquaLenis?.start();
      opener?.focus({ preventScroll: true });
    });
  }

  /* ---------- Efecto de ondas de agua (ripple) ---------- */
  if (!reduceMotion) {
    const layer = document.createElement('div');
    layer.className = 'ripples-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    const spawn = (x, y, soft) => {
      if (layer.childElementCount > (soft ? 14 : 18)) return;
      const r = document.createElement('span');
      r.className = soft ? 'ripple ripple-soft' : 'ripple';
      r.style.left = `${x}px`;
      r.style.top = `${y}px`;
      r.innerHTML = soft ? '<i></i>' : '<i></i><i></i><i></i>';
      layer.appendChild(r);
      setTimeout(() => r.remove(), soft ? 1300 : 1700);
    };

    // Clic o toque: ondas completas
    document.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      spawn(e.clientX, e.clientY, false);
    }, { passive: true });

    // Mover el ratón: ondas suaves cada cierta distancia (solo con ratón)
    let lx = null, ly = null, lt = 0;
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || document.body.classList.contains('dialog-open')) return;
      const now = performance.now();
      if (lx !== null && Math.hypot(e.clientX - lx, e.clientY - ly) < 90) return;
      if (now - lt < 120) return;
      lx = e.clientX; ly = e.clientY; lt = now;
      spawn(e.clientX, e.clientY, true);
    }, { passive: true });
  }
})();
