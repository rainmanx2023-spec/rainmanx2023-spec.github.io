/* v5 motion layer: smooth scroll (Lenis, desktop only), custom cursor, corner readouts, title reveal, tilted screens.
   Rules: every loop is event-driven and stops when nothing is moving (idle = 0 frames); nothing runs while the tab is hidden;
   reduced-motion, touch and small screens get static states; WebGL falls back to hairline rings when the GPU is software or missing. */
(() => {
  'use strict';
  const d = document, root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = mqReduce.matches;
  const fine = mqFine.matches && !reduce;
  const wide = innerWidth > 1024;
  const isStatic = /[?&]static/.test(location.search) || root.classList.contains('static');
  if (isStatic) root.classList.add('static');
  if (isStatic) $$('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });   // full-page captures need every image
  // if motion gets switched off while the page is open, every loop checks this flag and winds down (no reload, nothing is lost)
  let halted = false, slowClock = null;
  const halt = () => {
    halted = true; if (slowClock) slowClock(); root.classList.add('static'); root.classList.remove('cur', 'cur-on', 'cur-big', 'smooth-on');
    if (lenis) { cancelAnimationFrame(lenisRaf); lenisRaf = 0; lenis.destroy(); lenis = null; }
  };
  mqReduce.addEventListener('change', () => { if (mqReduce.matches) halt(); });
  mqFine.addEventListener('change', () => { if (!mqFine.matches) halt(); });

  /* ---------- ready: fonts in, then the entrance runs ---------- */
  let started = false;
  const start = () => { if (!started) { started = true; requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready'))); } };
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(start);
  setTimeout(start, 1200);

  /* ---------- chrome: grain, hairline grid, corner readouts ---------- */
  const mk = (tag, cls, txt) => { const e = d.createElement(tag); e.className = cls; if (txt) e.textContent = txt; d.body.appendChild(e); e.setAttribute('aria-hidden', 'true'); return e; };
  mk('div', 'grain');
  const grid = mk('div', 'vgrid'); const gin = d.createElement('div'); for (let i = 0; i < 4; i++) gin.appendChild(d.createElement('i')); grid.appendChild(gin);
  mk('div', 'corner bl', 'Kawasaki, Japan');
  const cbr = mk('div', 'corner br');
  const pad2 = (n) => String(n).padStart(2, '0');
  const jstParts = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tokyo' });
  const tick = () => {
    const p = Object.fromEntries(jstParts.formatToParts(new Date()).map((x) => [x.type, x.value]));
    cbr.textContent = p.year + '.' + p.month + '.' + p.day + ' ' + p.hour + ':' + p.minute + (reduce ? '' : ':' + p.second) + ' JST';
  };
  tick();
  if (!isStatic) {
    let every = reduce ? 30000 : 1000;
    let timer = setInterval(tick, every);
    d.addEventListener('visibilitychange', () => { clearInterval(timer); timer = 0; if (!d.hidden) { tick(); timer = setInterval(tick, every); } });
    slowClock = () => { every = 30000; clearInterval(timer); timer = setInterval(tick, every); };
  }

  /* ---------- smooth scroll: Lenis 1.3.4 (MIT, vendored, read through: no network, eval or storage calls) ---------- */
  let lenis = null, lenisRaf = 0, lenisIdle = 0;
  const lenisTick = (t) => {
    lenis.raf(t);
    if (lenis.isScrolling) lenisIdle = t;
    if (halted || d.hidden || t - lenisIdle > 600) { lenisRaf = 0; return; }
    lenisRaf = requestAnimationFrame(lenisTick);
  };
  const lenisWake = () => { if (lenis && !lenisRaf && !d.hidden) { lenisIdle = performance.now(); lenisRaf = requestAnimationFrame(lenisTick); } };
  if (window.Lenis && fine && wide && !isStatic) {
    lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), anchors: true });
    ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'resize', 'hashchange'].forEach((ev) => addEventListener(ev, lenisWake, { passive: true }));
    d.addEventListener('visibilitychange', () => { if (d.hidden) { cancelAnimationFrame(lenisRaf); lenisRaf = 0; } else lenisWake(); });
    addEventListener('pagehide', () => { cancelAnimationFrame(lenisRaf); lenisRaf = 0; lenis.destroy(); lenis = null; });
    d.addEventListener('menu-toggle', (e) => { if (lenis) { if (e.detail && e.detail.open) lenis.stop(); else lenis.start(); } });
    root.classList.add('smooth-on');
    lenisWake();
  }

  /* ---------- custom cursor: a dot and a trailing ring; stops moving once the ring has caught up ---------- */
  if (fine && !isStatic) {
    const dot = mk('div', 'cur-dot'), ring = mk('div', 'cur-ring'); const lab = d.createElement('span'); ring.appendChild(lab);
    root.classList.add('cur');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, seen = false, raf = 0;
    const loop = () => {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      raf = (!halted && !d.hidden && (Math.abs(mx - rx) > 0.3 || Math.abs(my - ry) > 0.3)) ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { if (halted) return; if (!raf && !d.hidden) raf = requestAnimationFrame(loop); };
    addEventListener('pointermove', (e) => {
      if (halted || e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!seen) { seen = true; rx = mx; ry = my; root.classList.add('cur-on'); }
      wake();
    }, { passive: true });
    d.addEventListener('pointerleave', () => root.classList.remove('cur-on'));
    d.addEventListener('visibilitychange', () => { if (d.hidden) { cancelAnimationFrame(raf); raf = 0; root.classList.remove('cur-on'); seen = false; } });
    const verb = (el) => (root.lang === 'zh-Hant' ? el.dataset.curZh : el.dataset.cur) || '';
    [['.work-row, .feature-card, .next-case', 'View', '看案例'], ['.mail', 'Mail', '寄信'], ['.hero-stage', 'Tilt', '傾斜']].forEach(([sel, en, zh]) => $$(sel).forEach((e) => { e.dataset.cur = en; e.dataset.curZh = zh; }));
    d.addEventListener('pointerover', (e) => {
      if (halted) return;
      const t = e.target.closest('[data-cur]');
      if (t) { lab.textContent = verb(t); root.classList.add('cur-big'); } else root.classList.remove('cur-big');
    });
  }

  /* ---------- title reveal: words rise out of a mask (zh: characters) ---------- */
  const cjk = /[⺀-鿿＀-￯]/;
  const splitTitle = (el) => {
    if (!el) return;
    $$('.wm', el).forEach((w) => w.replaceWith(w.textContent));
    el.normalize();
    let i = 0;
    const wrap = (txt) => {
      const frag = d.createDocumentFragment();
      const parts = cjk.test(txt) ? txt.match(/[^，。、；：！？）」』》〉,.;:!?)]?[，。、；：！？）」』》〉,.;:!?)]*/gu) || [txt] : txt.split(/(\s+)/);   // zh: keep closing punctuation with its character
      parts.forEach((p) => {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
        const m = d.createElement('span'); m.className = 'wm';
        const w = d.createElement('span'); w.className = 'wi'; w.style.setProperty('--i', i++); w.textContent = p;
        m.appendChild(w); frag.appendChild(m);
      });
      return frag;
    };
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) n.replaceWith(wrap(n.textContent));
      else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(el);
    const lab = el.cloneNode(true); $$('br', lab).forEach((b) => b.replaceWith(' '));
    el.setAttribute('aria-label', lab.textContent.replace(/\s+/g, ' ').trim());
  };
  const titles = () => [$('.hero-h'), $('h1.c-title')].forEach(splitTitle);
  titles();
  d.addEventListener('langchange', titles);

  /* ---------- Selected Work: the fixed preview slot follows whichever row is hovered or focused (no floating UI) ---------- */
  const slot = $('#work-slot');
  if (slot && fine && wide) {
    const rows = $$('.work-row');
    rows.forEach((row, i) => {
      const on = () => { slot.dataset.active = String(i); };
      row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
      row.addEventListener('focus', on);
    });
  }

  /* ---------- masked reveals on the way down: each block opens once, 600ms ---------- */
  if (!reduce && !isStatic && 'IntersectionObserver' in window) {
    const blocks = $$('.feature-card .stage, .work-row, #about .wrap > :not(.sec-h), #services .wrap > :not(.sec-h), #contact .wrap > :not(.sec-h), .screen-shot, .chap .big, .decs > li');
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target; io.unobserve(el); el.classList.add('in');
      setTimeout(() => el.classList.remove('mk', 'in'), 900);   // clip-path off again afterwards, so nothing stays clipped
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0 });
    blocks.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight * 0.9) return;   // already on screen at load: no mask
      el.style.setProperty('--k', String(Array.from(el.parentElement.children).indexOf(el) % 4));
      el.classList.add('mk'); io.observe(el);
    });
  }

  /* ---------- case pages: a running total for the single-screen numbers ---------- */
  $$('.screen-stack').forEach((st) => {
    const shots = $$('.screen-shot', st);
    shots.forEach((f) => { f.dataset.total = String(shots.length).padStart(2, '0'); });
  });

  /* ---------- hero: tilted real screens (pointer + scroll) and the light ring ---------- */
  const stage = $('#hero-stage');
  const hero = $('.hero');
  if (stage && hero) {
    let tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, raf = 0, visible = true;
    const apply = () => {
      stage.style.setProperty('--px', cx.toFixed(3));
      stage.style.setProperty('--py', cy.toFixed(3));
      stage.style.setProperty('--sy', sy.toFixed(1));
    };
    const loop = () => {
      cx += (tx - cx) * 0.1; cy += (ty - cy) * 0.1;
      apply();
      raf = (!halted && visible && !d.hidden && (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002)) ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { if (halted) return; if (!raf && visible && !d.hidden) raf = requestAnimationFrame(loop); };
    const onScroll = () => { if (halted) return; sy = clamp(scrollY, 0, 900); apply(); };
    if (fine && !isStatic) {
      addEventListener('scroll', onScroll, { passive: true });
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        wake();
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; wake(); });
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(hero);
      onScroll();
    }

    let cycleSet = null;
    const ctl = $('.stage-ctl');
    if (ctl) {
      const btns = $$('button', ctl);
      const mark = () => btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.focus === stage.dataset.focus)));
      btns.forEach((b) => b.addEventListener('click', () => { stage.dataset.focus = b.dataset.focus; if (cycleSet) cycleSet(Number(b.dataset.focus)); mark(); }));
      new MutationObserver(mark).observe(stage, { attributes: true, attributeFilter: ['data-focus'] });
      mark();
    }
    /* ---- 7s loop: light chart, dark chart, watchlist take the front in turn (desktop mouse only; pauses on hover, hidden tab, off-screen) ---- */
    if (fine && wide && !isStatic) {
      const order = [1, 2, 0];
      let k = 0, timer = 0, hover = false;
      cycleSet = (f) => { const i = order.indexOf(f); if (i >= 0) k = i; if (!halted && !hover) { clearTimeout(timer); timer = setTimeout(step, 7000); } };
      const step = () => { timer = 0; if (halted || d.hidden || !visible || hover) return; k = (k + 1) % order.length; stage.dataset.focus = String(order[k]); arm(); };
      const arm = () => { clearTimeout(timer); timer = setTimeout(step, 7000); };
      setTimeout(() => { if (!timer) arm(); }, 2600);
      stage.addEventListener('pointerenter', () => { hover = true; clearTimeout(timer); timer = 0; });
      stage.addEventListener('pointerleave', () => { hover = false; if (!halted) arm(); });
      d.addEventListener('visibilitychange', () => { if (d.hidden) { clearTimeout(timer); timer = 0; } else if (!halted && !hover) arm(); });
      new IntersectionObserver((es) => { if (!es[0].isIntersecting) { clearTimeout(timer); timer = 0; } else if (!halted && !hover && !timer) arm(); }).observe(hero);
    }
  }
})();
