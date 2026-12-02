(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = mqReduce.matches;
  const onReduce = [];   // callbacks that snap running animations when the preference flips to reduce
  mqReduce.addEventListener('change', () => { reduce = mqReduce.matches; if (reduce) onReduce.forEach((f) => f()); });
  const isZh = () => root.lang === 'zh-Hant';

  /* ---------- CSS custom properties from data attributes (no inline style attributes under CSP) ---------- */
  $$('[data-s]').forEach((el) => {
    el.style.setProperty('--s', el.dataset.s);
    if (el.dataset.d) el.style.setProperty('--d', el.dataset.d);
  });

  /* ---------- Dual Theme (Dark / Light) ---------- */
  const themeBtn = $('#theme-btn');
  const setTheme = (mode) => {
    const t = mode === 'light' ? 'light' : 'dark';
    root.dataset.theme = t;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#F7F8FA' : '#0B0D10');
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(t === 'light'));
      const label = themeBtn.querySelector('span');
      if (label) {
        label.textContent = t === 'light' ? (isZh() ? '暗色' : 'Dark') : (isZh() ? '亮色' : 'Light');
      }
      themeBtn.setAttribute('aria-label', isZh() ? (t === 'light' ? '切換至暗色模式' : '切換至亮色模式') : (t === 'light' ? 'Switch to dark mode' : 'Switch to light mode'));
    }
    try { localStorage.setItem('v4theme', t); } catch (e) {}
  };
  let initTheme = 'dark';
  try {
    const saved = localStorage.getItem('v4theme');
    if (saved === 'light' || saved === 'dark') initTheme = saved;
    else if (matchMedia('(prefers-color-scheme: light)').matches) initTheme = 'light';
  } catch (e) {}
  if (/[?&]theme=light/.test(location.search)) initTheme = 'light';
  if (/[?&]theme=dark/.test(location.search)) initTheme = 'dark';
  setTheme(initTheme);
  if (themeBtn) {
    themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light'));
  }

  /* ---------- Language (EN / 繁中) ---------- */
  const store = new Map();
  const setLang = (l) => {
    const zh = l === 'zh';
    root.lang = zh ? 'zh-Hant' : 'en';
    $$('[data-zh]').forEach((el) => {
      const isSvg = el instanceof SVGElement;
      if (!store.has(el)) store.set(el, isSvg ? el.textContent : el.innerHTML);
      if (isSvg) el.textContent = zh ? el.dataset.zh : store.get(el);
      else el.innerHTML = zh ? el.dataset.zh : store.get(el);
    });
    $$('[data-zh-label]').forEach((el) => {
      if (!el.dataset.enLabel) el.dataset.enLabel = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', zh ? el.dataset.zhLabel : el.dataset.enLabel);
    });
    const tz = $('meta[name="title-zh"]');
    const te = $('meta[name="title-en"]');
    if (tz && te) d.title = zh ? tz.content : te.content;
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === (zh ? 'zh' : 'en'))));
    setTheme(root.dataset.theme || 'dark');
    if (typeof syncMenuLabel === 'function') syncMenuLabel();
    d.dispatchEvent(new CustomEvent('langchange'));   // fx.js re-splits the display titles
    try { localStorage.setItem('v4lang', zh ? 'zh' : 'en'); } catch (e) {}
  };
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  try {
    if (/[?&]lang=en/.test(location.search)) setLang('en');
    else if (/[?&]lang=zh/.test(location.search) || localStorage.getItem('v4lang') === 'zh') setLang('zh');
  } catch (e) {}

  /* ---------- Mobile Menu: modal. Tab is trapped, the page behind is inert and scroll-locked ---------- */
  let syncMenuLabel = null;
  const mbtn = $('#menu-btn');
  const menu = $('#menu');
  if (mbtn && menu) {
    const hdr = $('#hdr');
    const spare = (el) => (!el.contains(mbtn) ? [el] : el === mbtn ? [] : [...el.children].flatMap(spare));
    const behind = () => $$('.hdr-in > *', hdr || d).flatMap(spare);   // everything in the header except the toggle itself
    let lockY = 0;
    const isOpen = () => mbtn.getAttribute('aria-expanded') === 'true';
    syncMenuLabel = () => mbtn.setAttribute('aria-label', isZh() ? (isOpen() ? '關閉選單' : '開啟選單') : (isOpen() ? 'Close menu' : 'Open menu'));
    const setOpen = (open) => {
      if (open === isOpen()) return;
      d.body.classList.toggle('menu-open', open);
      mbtn.setAttribute('aria-expanded', String(open));
      syncMenuLabel();
      menu.inert = !open;
      const main = $('#main'); if (main) main.inert = open;
      behind().forEach((el) => { el.inert = open; });
      d.dispatchEvent(new CustomEvent('menu-toggle', { detail: { open } }));
      if (open) {
        lockY = scrollY;
        d.body.style.position = 'fixed'; d.body.style.top = (-lockY) + 'px'; d.body.style.width = '100%';
        const first = $('a', menu); if (first) first.focus();
      } else {
        d.body.style.position = ''; d.body.style.top = ''; d.body.style.width = '';
        scrollTo(0, lockY);
        mbtn.focus({ preventScroll: true });
      }
    };
    menu.inert = true;
    syncMenuLabel();
    mbtn.addEventListener('click', () => setOpen(!isOpen()));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => setOpen(false)));
    d.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab') return;
      const ring = [...$$('a', menu), mbtn];   // the only focusable things while open
      const i = ring.indexOf(d.activeElement);
      e.preventDefault();
      ring[(i + (e.shiftKey ? -1 : 1) + ring.length) % ring.length].focus();
    });
    matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
  }

  /* ---------- Interactive Light/Dark Wipes (pointer drag + keyboard range slider) ---------- */
  $$('[data-wipe-group]').forEach((group) => {
    const wipe = $('.wipe', group);
    const range = $('input[type="range"]', group);
    if (!wipe || !range) return;
    let p = 0.5, target = 0.5, raf = 0, dragging = false;
    const apply = () => {
      wipe.style.setProperty('--p', p.toFixed(4));
      range.value = String(Math.round(p * 100));
    };
    const tick = () => {
      raf = 0;
      p += (target - p) * 0.22;
      apply();
      if (Math.abs(target - p) > 0.002) raf = requestAnimationFrame(tick);
      else { p = target; apply(); }
    };
    const go = (val, instant) => {
      target = clamp(val, 0.04, 0.96);
      if (instant || reduce) { p = target; apply(); }
      else if (!raf) raf = requestAnimationFrame(tick);
    };
    const ratioFromX = (cx) => {
      const r = wipe.getBoundingClientRect();
      return (cx - r.left) / r.width;
    };
    apply();
    onReduce.push(() => { cancelAnimationFrame(raf); raf = 0; p = target; apply(); });
    range.addEventListener('input', () => go(Number(range.value) / 100, true));
    wipe.addEventListener('pointerdown', (e) => {
      dragging = true;
      wipe.setPointerCapture(e.pointerId);
      go(ratioFromX(e.clientX), true);
    });
    wipe.addEventListener('pointermove', (e) => {
      if (dragging) go(ratioFromX(e.clientX), true);
    });
    const end = () => { dragging = false; };
    wipe.addEventListener('pointerup', end);
    wipe.addEventListener('pointercancel', end);
  });

  /* ---------- Accordion (with inert sync for accessibility tree) ---------- */
  const syncAcc = () => {
    $$('.acc-b').forEach((btn) => {
      const panel = d.getElementById(btn.getAttribute('aria-controls') || '');
      if (panel) panel.inert = btn.getAttribute('aria-expanded') !== 'true';
    });
  };
  syncAcc();
  $$('.acc-b').forEach((b) => {
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') === 'true';
      $$('.acc-b').forEach((o) => o.setAttribute('aria-expanded', 'false'));
      b.setAttribute('aria-expanded', String(!open));
      syncAcc();
    });
  });

  /* ---------- Static JST Footer Clock (non-colliding) ---------- */
  const jst = $('#jst-clock');
  if (jst && !/[?&]static/.test(location.search)) {
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tokyo' });
    const update = () => { jst.textContent = 'Kawasaki, Japan · ' + fmt.format(new Date()) + ' JST'; };
    update();
    let clockTimer = setInterval(update, 30000);
    d.addEventListener('visibilitychange', () => {
      clearInterval(clockTimer); clockTimer = 0;
      if (!d.hidden) { update(); clockTimer = setInterval(update, 30000); }
    });
  }
})();

/* Lightbox for case screens: click any screen to view it full size */
(function () {
  var shots = Array.prototype.slice.call(document.querySelectorAll('.screen-shot img'));
  if (!shots.length) return;
  var lb = document.createElement('div');
  lb.className = 'lb';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = '<button class="lb-x" aria-label="Close">\u00d7</button>' +
    '<p class="lb-count mono" aria-live="polite"></p>' +
    '<button class="lb-p" aria-label="Previous">\u2039</button>' +
    '<div class="lb-scroll"><img alt=""><p class="lb-cap mono"></p></div>' +
    '<button class="lb-n" aria-label="Next">\u203a</button>';
  document.body.appendChild(lb);
  var img = lb.querySelector('img'), cap = lb.querySelector('.lb-cap'), sc = lb.querySelector('.lb-scroll'), count = lb.querySelector('.lb-count');
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var idx = 0;
  function captionFor(el) {
    var f = el.closest('figure');
    var c = f ? f.querySelector('figcaption') : null;
    return c ? c.textContent.trim() : (el.getAttribute('alt') || '');
  }
  function show(i) {
    idx = (i + shots.length) % shots.length;
    img.src = shots[idx].currentSrc || shots[idx].src;
    img.alt = shots[idx].alt || '';
    cap.textContent = captionFor(shots[idx]);
    count.textContent = pad(idx + 1) + ' / ' + pad(shots.length);
    sc.scrollTop = 0;
  }
  function open(i) { show(i); lb.classList.add('open'); document.documentElement.classList.add('lb-open'); document.body.style.overflow = 'hidden'; }
  function close() { lb.classList.remove('open'); document.documentElement.classList.remove('lb-open'); document.body.style.overflow = ''; }
  shots.forEach(function (s, i) {
    s.setAttribute('tabindex', '0');
    s.addEventListener('click', function () { open(i); });
    s.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(i); });
  });
  lb.querySelector('.lb-x').addEventListener('click', close);
  lb.querySelector('.lb-p').addEventListener('click', function () { show(idx - 1); });
  lb.querySelector('.lb-n').addEventListener('click', function () { show(idx + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target === sc) close(); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
  var tx = null;
  lb.addEventListener('touchstart', function (e) { tx = e.changedTouches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 48) show(idx + (dx < 0 ? 1 : -1));
    tx = null;
  }, { passive: true });
})();
