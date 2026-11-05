/* =========================================================
   GRID COMPANY — motion
   Motor de animação "scroll-scrub": cada elemento com data-fx
   se move proporcionalmente à rolagem (não é animação de uma vez só).

   data-fx = slideUp | slideDown | slideLeft | slideRight
   data-v  = deslocamento inicial em % do próprio elemento
   data-p  = quanto da altura da tela (%) leva para chegar à posição final
   data-o  = opacidade inicial (opcional)
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (n, a, b) => Math.min(Math.max(n, a), b);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Ano ---------- */
  $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- Menu ---------- */
  const menu = $('.menu-overlay');
  const openBtn = $('[data-menu-open]');
  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', String(!open));
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-is-open', open);
  };
  openBtn.addEventListener('click', () => setMenu(true));
  $$('[data-menu-close]').forEach((el) => el.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

  /* ---------- Timecode do visor (24fps) ---------- */
  const tc = $('[data-timecode]');
  if (tc) {
    const video = $('[data-hero-video]');
    const t0 = performance.now();
    const pad = (n) => String(n).padStart(2, '0');
    const tick = (now) => {
      // usa o tempo real do vídeo; sem vídeo, conta desde o carregamento
      const secs = video && video.readyState > 0 ? video.currentTime : (now - t0) / 1000;
      const totalFrames = Math.floor(secs * 24);
      const f = totalFrames % 24;
      const s = Math.floor(totalFrames / 24);
      tc.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Vídeo da home: pausa fora da tela ---------- */
  const heroVideo = $('[data-hero-video]');
  if (heroVideo) {
    if (reduceMotion) heroVideo.removeAttribute('autoplay'), heroVideo.pause();
    new IntersectionObserver(([e]) => {
      if (reduceMotion) return;
      e.isIntersecting ? heroVideo.play().catch(() => {}) : heroVideo.pause();
    }).observe(heroVideo);
  }

  /* ---------- Reels dos serviços: só carregam/tocam quando visíveis ---------- */
  const reelIO = new IntersectionObserver((entries) => {
    entries.forEach(({ target: v, isIntersecting }) => {
      if (isIntersecting && !reduceMotion) v.play().catch(() => {});
      else {
        v.pause();
        // saiu da tela com som ligado: desliga o som também
        const b = v.parentElement.querySelector('[data-reel-sound][aria-pressed="true"]');
        if (b) b.click();
      }
    });
  }, { threshold: 0.25 });
  $$('[data-reel]').forEach((v) => reelIO.observe(v));

  /* Som: só um reel com áudio por vez */
  const soundBtns = $$('[data-reel-sound]');
  const setSound = (btn, on) => {
    const v = btn.parentElement.querySelector('video');
    v.muted = !on;
    if (on) { v.currentTime = 0; v.play().catch(() => {}); }
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Desativar som' : 'Ativar som');
    btn.querySelector('i').className = `fa-solid ${on ? 'fa-volume-high' : 'fa-volume-xmark'}`;
  };
  soundBtns.forEach((btn) => btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    soundBtns.forEach((b) => b !== btn && setSound(b, false));
    setSound(btn, on);
  }));

  /* ---------- Artes dos serviços: animam só quando visíveis ---------- */
  const arteIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle('is-on', e.isIntersecting));
  }, { threshold: 0.1 });
  $$('.arte').forEach((a) => arteIO.observe(a));

  /* ---------- Carrosséis (posts do feed) ---------- */
  $$('[data-carrossel]').forEach((c) => {
    const track = $('.carrossel__track', c);
    const slides = $$('img', track);
    const dots = $$('[data-dots] button', c);
    const prev = $('[data-prev]', c);
    const next = $('[data-next]', c);
    const cont = $('[data-contador]', c);
    let idx = 0;
    const go = (i) => track.scrollTo({ left: clamp(i, 0, slides.length - 1) * track.clientWidth });
    const sync = () => {
      idx = Math.round(track.scrollLeft / track.clientWidth);
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === idx)));
      prev.disabled = idx === 0;
      next.disabled = idx === slides.length - 1;
      cont.textContent = `${idx + 1}/${slides.length}`;
    };
    prev.addEventListener('click', () => go(idx - 1));
    next.addEventListener('click', () => go(idx + 1));
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
    });
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });

    // arrastar com o mouse no desktop
    let startX = 0, startLeft = 0, dragging = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      dragging = true; startX = e.clientX; startLeft = track.scrollLeft;
      track.style.scrollSnapType = 'none'; track.style.scrollBehavior = 'auto';
      track.setPointerCapture(e.pointerId);
    });
    track.addEventListener('pointermove', (e) => {
      if (dragging) track.scrollLeft = startLeft - (e.clientX - startX);
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      track.style.scrollSnapType = ''; track.style.scrollBehavior = '';
      const dx = e.clientX - startX;
      const base = Math.round(startLeft / track.clientWidth);
      go(Math.abs(dx) > 40 ? base - Math.sign(dx) : base);
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    sync();
  });

  /* ---------- Contadores ---------- */
  const counters = $$('[data-count]');
  const runCounter = (el) => {
    const target = +el.dataset.count;
    if (reduceMotion) return (el.textContent = target);
    const dur = 1600;
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / dur, 0, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { runCounter(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.6 });
  counters.forEach((c) => io.observe(c));

  /* ---------- Header: troca de cor conforme a seção ---------- */
  const header = $('.site-header');
  const headerZones = $$('[data-header]');
  let lastY = 0;
  const updateHeader = (y) => {
    const probe = header.offsetHeight / 2;
    const zone = headerZones.find((z) => {
      const r = z.getBoundingClientRect();
      return r.top <= probe && r.bottom > probe;
    });
    header.classList.toggle('on-light', !!zone && zone.dataset.header === 'dark');
    // esconde ao rolar para baixo, mostra ao subir
    header.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.8);
    lastY = y;
  };

  if (reduceMotion) {
    addEventListener('scroll', () => updateHeader(scrollY), { passive: true });
    updateHeader(scrollY);
    return;
  }

  /* ---------- Scroll FX ---------- */
  const fxItems = $$('[data-fx]').map((el) => ({
    el,
    fx: el.dataset.fx,
    v: parseFloat(el.dataset.v ?? 30),
    p: parseFloat(el.dataset.p ?? 30),
    o: el.dataset.o !== undefined ? parseFloat(el.dataset.o) : null,
    top: 0,
  }));

  const heroRows = $$('[data-hero]').map((el) => ({
    el, dir: +el.dataset.hero, base: +el.dataset.base,
  }));
  const hero = $('.hero');
  const heroFrame = $('.hero__frame');
  const manifesto = $('.manifesto');
  const manifestoText = $('.manifesto__texto');

  const transformFor = (fx, a) => {
    switch (fx) {
      case 'slideUp': return `translate3d(0, ${a}%, 0)`;
      case 'slideDown': return `translate3d(0, ${-a}%, 0)`;
      case 'slideLeft': return `translate3d(${a}%, 0, 0)`;   // entra vindo da direita
      case 'slideRight': return `translate3d(${-a}%, 0, 0)`; // entra vindo da esquerda
      default: return 'none';
    }
  };

  // mede a posição "real" (sem transform) de cada elemento
  const measure = () => {
    fxItems.forEach((i) => (i.el.style.transform = 'none'));
    const y = scrollY;
    fxItems.forEach((i) => (i.top = i.el.getBoundingClientRect().top + y));
    render();
  };

  const render = () => {
    const y = scrollY;
    const vh = innerHeight;

    fxItems.forEach((i) => {
      const prog = clamp((y + vh - i.top) / (vh * (i.p / 100)), 0, 1);
      i.el.style.transform = transformFor(i.fx, (1 - prog) * i.v);
      if (i.o !== null) i.el.style.opacity = i.o + (1 - i.o) * prog;
    });

    // HERO: palavras gigantes deslizam em direções opostas
    const h = clamp(y / hero.offsetHeight, 0, 1);
    const travel = innerWidth < 768 ? 60 : 28;
    heroRows.forEach((r) => {
      r.el.style.transform = `translate3d(${r.base + r.dir * h * travel}vw, 0, 0)`;
    });
    heroFrame.style.transform = `translate(-50%, calc(-50% + ${h * 30}vh)) scale(${1 + h * 0.25})`;

    // MANIFESTO: texto fixo que aproxima e some
    const mr = manifesto.getBoundingClientRect();
    const mp = clamp(-mr.top / (mr.height - vh), 0, 1);
    manifestoText.style.transform = `scale(${0.9 + mp * 0.2})`;
    manifestoText.style.opacity = mp < 0.85 ? 1 : 1 - (mp - 0.85) / 0.15;

    updateHeader(y);
  };

  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { render(); ticking = false; });
  }, { passive: true });

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 120); });
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  measure();
})();
