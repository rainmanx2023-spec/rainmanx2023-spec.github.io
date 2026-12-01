(() => {
  'use strict';
  const d = document, root = d.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  if (/[?&]static/.test(location.search)) root.classList.add('static');

  /* ---------- ready: start load choreography once the fonts are in ---------- */
  let started = false;
  const start = () => { if (!started) { started = true; requestAnimationFrame(() => root.classList.add('ready')); } };
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(start);
  setTimeout(start, 1200);

  /* ---------- clock (Kawasaki is on Japan Standard Time) ---------- */
  const clock = $('#clock');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tokyo' });
    const tick = () => { clock.textContent = 'Kawasaki ' + fmt.format(new Date()) + ' JST'; };
    tick(); setInterval(tick, 20000);
  }

  /* ---------- header: theme follows the section underneath, hides on scroll down ---------- */
  const hdr = $('#hdr');
  if (hdr) {
    const secs = $$('[data-hdr]');
    let last = scrollY, tick = false;
    const theme = () => {
      tick = false;
      const y = 34; // middle of the header bar
      for (const s of secs) {
        const r = s.getBoundingClientRect();
        if (r.top <= y && r.bottom > y) { hdr.classList.toggle('on-ink', s.dataset.hdr === 'ink'); break; }
      }
    };
    addEventListener('scroll', () => {
      const y = scrollY;
      if (Math.abs(y - last) > 6) { hdr.classList.toggle('hide', y > last && y > 240 && !d.body.classList.contains('menu-open')); last = y; }
      if (!tick) { tick = true; requestAnimationFrame(theme); }
    }, { passive: true });
    addEventListener('resize', theme, { passive: true });
    theme();
  }

  /* ---------- mobile menu ---------- */
  const mbtn = $('#menu-btn'), menu = $('#menu');
  if (mbtn && menu) {
    const set = (open) => {
      d.body.classList.toggle('menu-open', open);
      mbtn.setAttribute('aria-expanded', open);
      mbtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.inert = !open;
      if (open) $('a', menu).focus(); else mbtn.focus({ preventScroll: true });
    };
    menu.inert = true;
    mbtn.addEventListener('click', () => set(mbtn.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => set(false)));
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.body.classList.contains('menu-open')) set(false); });
    matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches && d.body.classList.contains('menu-open')) set(false); });
  }

  /* ---------- hero headline: letters for the weight wave (read once, write in one batch) ---------- */
  const h1 = $('.hero-h');
  function splitLetters(scope) {
    $$('.w', scope).forEach((w) => {
      if (w.dataset.split) return;
      const t = w.textContent; w.textContent = '';
      [...t].forEach((c) => { const s = d.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.textContent = c; w.appendChild(s); });
      w.dataset.split = '1';
    });
  }
  function buildH1(lines) {
    h1.textContent = '';
    let i = 0;
    lines.forEach((html) => {
      const ln = d.createElement('span'); ln.className = 'ln';
      const tpl = d.createElement('template'); tpl.innerHTML = html;
      const emit = (node, parent) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            n.textContent.split(/(\s+)/).forEach((p) => {
              if (!p) return;
              if (/^\s+$/.test(p)) { parent.appendChild(d.createTextNode(' ')); return; }
              const w = d.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++); w.textContent = p; parent.appendChild(w);
            });
          } else if (n.nodeType === 1) { const el = d.createElement(n.tagName); parent.appendChild(el); emit(n, el); }
        });
      };
      emit(tpl.content, ln); h1.appendChild(ln);
    });
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
    splitLetters(h1);
    cacheCenters();
  }
  let centers = [];
  function cacheCenters() {
    if (!h1) return;
    const sy = scrollY, sx = scrollX;
    centers = $$('.ch', h1).map((c) => { const r = c.getBoundingClientRect(); return { c, x: r.left + r.width / 2 + sx, y: r.top + r.height / 2 + sy }; });
  }
  if (h1) {
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
    splitLetters(h1);
    if (fine && !reduce) {
      const hero = $('.hero');
      let px = -9999, py = -9999, raf = 0, hot = false;
      const base = 600, peak = 800, sigma = 150;
      const paint = () => {
        raf = 0;
        const sx = scrollX, sy = scrollY;
        // pure math on cached rest positions, then one batched write: no layout reads inside the loop
        const out = centers.map(({ x, y }) => {
          const dx = px - (x - sx), dy = py - (y - sy);
          return Math.round(base + (peak - base) * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)));
        });
        centers.forEach(({ c }, i) => c.style.setProperty('--wg', out[i]));
      };
      hero.addEventListener('pointerenter', () => { cacheCenters(); hot = true; });
      hero.addEventListener('pointermove', (e) => { if (!hot) return; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint); });
      hero.addEventListener('pointerleave', () => { hot = false; px = py = -9999; if (!raf) raf = requestAnimationFrame(paint); });
      d.fonts && d.fonts.ready.then(() => setTimeout(cacheCenters, 1800));
      addEventListener('resize', () => { cacheCenters(); }, { passive: true });
    }
  }

  /* ---------- reading paragraph ---------- */
  const read = $('#read');
  function splitRead() {
    if (!read) return;
    const t = read.textContent; read.textContent = '';
    const cjk = /[　-鿿]/.test(t);
    (cjk ? [...t] : t.split(/(\s+)/)).forEach((p) => {
      if (!p) return;
      if (/^\s+$/.test(p)) { read.appendChild(d.createTextNode(' ')); return; }
      const s = d.createElement('span'); s.className = 'rw'; s.textContent = p; read.appendChild(s);
    });
  }
  splitRead();

  /* ---------- language ---------- */
  const store = new Map();
  function setLang(l) {
    root.lang = l === 'zh' ? 'zh-Hant' : 'en';
    $$('[data-zh]').forEach((el) => {
      if (!store.has(el)) store.set(el, el.textContent);
      el.textContent = l === 'zh' ? el.dataset.zh : store.get(el);
      if (el === read) splitRead();
    });
    $$('[data-zh-label]').forEach((el) => {
      if (!el.dataset.enLabel) el.dataset.enLabel = el.getAttribute('aria-label');
      el.setAttribute('aria-label', l === 'zh' ? el.dataset.zhLabel : el.dataset.enLabel);
    });
    const tz = $('meta[name="title-zh"]'), te = $('meta[name="title-en"]');
    if (tz && te) d.title = l === 'zh' ? tz.content : te.content;
    if (h1) buildH1(JSON.parse(h1.dataset['lines' + (l === 'zh' ? 'Zh' : 'En')]));
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === l));
    try { localStorage.setItem('v2lang', l); } catch (e) {}
  }
  $$('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  try { if (localStorage.getItem('v2lang') === 'zh') setLang('zh'); } catch (e) {}

  /* ---------- hero demo: the real light/dark pair, scrubbed by the pointer, by drag or by the slider ---------- */
  const demo = $('#hero-wipe');
  if (demo) {
    const range = $('#hero-range'), box = demo.closest('.hero-demo');
    let p = 0.5, target = 0.5, raf = 0, touched = false;
    const apply = () => { demo.style.setProperty('--p', p.toFixed(4)); range.value = Math.round(p * 100); };
    const step = () => { raf = 0; p += (target - p) * 0.18; apply(); if (Math.abs(target - p) > 0.002) raf = requestAnimationFrame(step); else { p = target; apply(); } };
    const go = (t, instant) => { target = clamp(t, 0, 1); if (instant || reduce) { p = target; apply(); } else if (!raf) raf = requestAnimationFrame(step); };
    const fromX = (cx) => { const r = demo.getBoundingClientRect(); return (cx - r.left) / r.width; };
    apply();
    range.addEventListener('input', () => { touched = true; go(range.value / 100, true); });
    let dragging = false;
    demo.addEventListener('pointerdown', (e) => { dragging = true; touched = true; demo.setPointerCapture(e.pointerId); go(fromX(e.clientX), true); });
    demo.addEventListener('pointermove', (e) => { if (dragging || (fine && e.pointerType === 'mouse')) { touched = true; go(fromX(e.clientX)); } });
    demo.addEventListener('pointerup', () => { dragging = false; });
    demo.addEventListener('pointercancel', () => { dragging = false; });
    $$('[data-set]', box).forEach((b) => b.addEventListener('click', () => { touched = true; go(+b.dataset.set, false); }));
    // one gentle introduction sweep, cancelled by the first interaction
    if (!reduce) {
      const seq = [0.18, 0.82, 0.5]; let k = 0;
      const sweep = () => { if (touched || k >= seq.length) return; go(seq[k++]); setTimeout(sweep, 1100); };
      setTimeout(sweep, 2300);
    }
  }

  /* ---------- scrubbed wipe blocks: sticky and scroll-scrubbed on desktop, position-scrubbed otherwise; manual input wins ---------- */
  $$('.wblock').forEach((track) => {
    const wipe = $('.wipe', track), range = $('input[type=range]', track), sticky = $('.wsticky', track);
    const setP = (p) => { wipe.style.setProperty('--p', p.toFixed(4)); range.value = Math.round(p * 100); };
    let locked = false;
    const progress = () => {
      const r = track.getBoundingClientRect();
      if (getComputedStyle(sticky).position === 'sticky') {
        const span = r.height - innerHeight;
        return clamp((clamp(-r.top / span, 0, 1) - 0.1) / 0.75, 0, 1);
      }
      const w = wipe.getBoundingClientRect(); // small screens: the phone's own travel through the viewport
      const c = (w.top + w.height / 2) / innerHeight;
      return clamp((0.95 - c) / 0.5, 0, 1);
    };
    const onScroll = () => {
      const r = track.getBoundingClientRect();
      const away = r.bottom < 0 || r.top > innerHeight;
      if (away) locked = false;           // leaving the section hands control back to scrolling
      if (!locked && !away) setP(progress());
    };
    range.addEventListener('input', () => { locked = true; wipe.style.setProperty('--p', (range.value / 100).toString()); });
    let drag = false;
    wipe.addEventListener('pointerdown', (e) => { drag = true; locked = true; wipe.setPointerCapture(e.pointerId); const r = wipe.getBoundingClientRect(); setP(clamp((e.clientX - r.left) / r.width, 0, 1)); });
    wipe.addEventListener('pointermove', (e) => { if (!drag) return; const r = wipe.getBoundingClientRect(); setP(clamp((e.clientX - r.left) / r.width, 0, 1)); });
    wipe.addEventListener('pointerup', () => { drag = false; });
    wipe.addEventListener('pointercancel', () => { drag = false; });
    if (reduce) setP(0.5); else { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll, { passive: true }); onScroll(); }
  });

  /* ---------- work index: cursor-following preview ---------- */
  const pv = $('#preview');
  if (pv && fine) {
    const imgs = $$('img', pv);
    let tx = 0, ty = 0, cx = 0, cy = 0, run = false, cur = 0;
    const loop = () => {
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
      pv.style.transform = `translate3d(${cx}px,${cy}px,0) rotate(${clamp((tx - cx) * 0.05, -6, 6)}deg)`;
      if (run) requestAnimationFrame(loop);
    };
    $$('[data-preview]').forEach((el) => {
      el.addEventListener('pointerenter', (e) => {
        const next = imgs[cur ^ 1], prev = imgs[cur];
        if (next.getAttribute('src') !== el.dataset.preview) next.src = el.dataset.preview;
        next.classList.add('on'); prev.classList.remove('on'); cur ^= 1;
        tx = cx = e.clientX + 28; ty = cy = e.clientY - 110;
        pv.classList.add('on');
        if (!run && !reduce) { run = true; requestAnimationFrame(loop); }
        if (reduce) pv.style.transform = `translate3d(${tx}px,${ty}px,0)`;
      });
      el.addEventListener('pointermove', (e) => { tx = e.clientX + 28; ty = e.clientY - 110; if (reduce) pv.style.transform = `translate3d(${tx}px,${ty}px,0)`; });
      el.addEventListener('pointerleave', () => { pv.classList.remove('on'); run = false; });
    });
  }

  /* ---------- magnetic controls ---------- */
  if (fine && !reduce) {
    $$('[data-magnet]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.28, y = (e.clientY - (r.top + r.height / 2)) * 0.4;
        el.style.transition = 'transform .15s var(--out), background-color .3s';
        el.style.transform = `translate(${clamp(x, -14, 14)}px,${clamp(y, -10, 10)}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transition = 'transform .7s var(--out), background-color .3s'; el.style.transform = ''; });
    });
  }

  /* ---------- accordion ---------- */
  $$('.acc-b').forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') === 'true';
    $$('.acc-b').forEach((o) => o.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(!open));
  }));

  /* ---------- segmented samples (width test) ---------- */
  $$('[data-seg]').forEach((box) => {
    $$('[data-v]', box).forEach((b) => b.addEventListener('click', () => {
      box.setAttribute('data-seg', b.dataset.v);
      $$('[data-v]', box).forEach((x) => x.setAttribute('aria-pressed', x === b));
    }));
  });

  /* ---------- loupe: magnify at the image's real pixel size ---------- */
  if (fine) $$('.loupe').forEach((loupe) => {
    const img = $('img', loupe), lens = $('.lens', loupe), L = 200;
    loupe.addEventListener('pointermove', (e) => {
      const r = img.getBoundingClientRect(), b = loupe.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      loupe.classList.toggle('on', inside);
      if (!inside) return;
      const z = Math.max(1.4, img.naturalWidth / r.width);
      lens.style.left = (e.clientX - b.left) + 'px'; lens.style.top = (e.clientY - b.top) + 'px';
      lens.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      lens.style.backgroundSize = (r.width * z) + 'px auto';
      lens.style.backgroundPosition = `${L / 2 - x * z}px ${L / 2 - y * z}px`;
    });
    loupe.addEventListener('pointerleave', () => loupe.classList.remove('on'));
  });

  /* ---------- cross-document view transitions: name the card on the way out and on the way back ---------- */
  const slugOf = (u) => { const m = /\/work\/([\w-]+)\.html/.exec(u || ''); return m ? m[1] : ''; };
  const nameCard = (slug) => {
    const card = slug && $(`[data-slug="${slug}"]`);
    if (!card) return () => {};
    const t = $('.mega, .t', card), st = $('.stage', card);
    if (t) t.style.viewTransitionName = 'case-title';
    if (st) st.style.viewTransitionName = 'case-stage';
    return () => { if (t) t.style.viewTransitionName = ''; if (st) st.style.viewTransitionName = ''; };
  };
  addEventListener('pageswap', (e) => {
    if (!e.viewTransition || !e.activation) return;
    const to = slugOf(e.activation.entry && e.activation.entry.url);
    if (to) { const undo = nameCard(to); e.viewTransition.finished.finally(undo); }
  });
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    const from = slugOf(navigation.activation && navigation.activation.from && navigation.activation.from.url);
    if (from) { const undo = nameCard(from); e.viewTransition.finished.finally(undo); }
    const fz = /[?&]vtfreeze=(\d+)/.exec(location.search);   // review aid: pause the transition at a given millisecond
    if (fz) e.viewTransition.ready.then(() => {
      const all = document.getAnimations();
      const vt = all.filter((a) => a.effect && a.effect.pseudoElement && a.effect.pseudoElement.indexOf('view-transition') > -1);
      vt.forEach((a) => { a.pause(); a.currentTime = +fz[1]; });
      try { sessionStorage.setItem('vtlog', JSON.stringify({ total: all.length, vt: vt.length, names: vt.map((a) => a.effect.pseudoElement).slice(0, 12) })); } catch (err) {}
    });
  });

  /* ---------- back to top ---------- */
  $$('[data-top]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }));
})();
