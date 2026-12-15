/* MyOfficeSpace site logic. GSAP + ScrollTrigger + Lenis (desktop only). */
(function () {
  'use strict';
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });

  var MOS = window.MOS = window.MOS || {};
  var IMGS = window.MOS_IMAGES, SLOTS = window.MOS_SLOTS;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = matchMedia('(pointer: fine)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var WA = '919000000000'; /* placeholder WhatsApp number */
  var navH = function () { return $('#nav').offsetHeight; };
  $('#yr').textContent = new Date().getFullYear();

  /* ---------- images with fallback chain ---------- */
  var PH = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#cdbfa6" stroke-width="1"/></pattern></defs><rect width="800" height="600" fill="#e7dcc8"/><rect width="800" height="600" fill="url(#p)"/></svg>');
  function setImg(img, key, w) {
    var list = (IMGS[key] || []).map(function (u) { return window.MOS_IMG(u, w || 2400); });
    var i = 0;
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onerror = function () {
      i++;
      if (i < list.length) img.src = list[i];
      else { img.onerror = null; img.src = PH; }
    };
    if (w && w < 2400 && list.length) {
      img.srcset = list[0] + ' ' + w + 'w, ' + window.MOS_IMG(IMGS[key][0], 2400) + ' 2400w';
      img.sizes = img.dataset.sizes || '(max-width: 767px) 90vw, 50vw';
      img.addEventListener('error', function () { img.removeAttribute('srcset'); }, { once: true });
    }
    img.src = list.length ? list[0] : PH;
  }
  MOS.setImg = setImg;
  function whenReady(img) {
    return new Promise(function (res) {
      var done = function () { (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(res); };
      if (img.complete && img.naturalWidth) done();
      else {
        var t = setTimeout(res, 6000);
        img.addEventListener('load', function () { clearTimeout(t); done(); }, { once: true });
      }
    });
  }
  MOS.whenReady = whenReady;

  /* curtain reveal, waits for decode. opts.scale false for images that have a CSS hover transform */
  var revealIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      revealIO.unobserve(e.target);
      runReveal(e.target);
    });
  }, { rootMargin: '900px 900px' });
  function prepReveal(wrap, key, scale, w) {
    var img = wrap.querySelector('img');
    wrap.classList.add('rv');
    wrap._key = key; wrap._scale = scale !== false; wrap._w = w;
    img.loading = 'eager';
    setImg(img, key, w); wrap._loaded = true;
    gsap.set(img, { clipPath: 'inset(100% 0% 0% 0%)' });
    revealIO.observe(wrap);
  }
  function runReveal(wrap) {
    var img = wrap.querySelector('img');
    if (!wrap._loaded) setImg(img, wrap._key, wrap._w);
    whenReady(img).then(function () {
      var from = { clipPath: 'inset(100% 0% 0% 0%)' }, to = { clipPath: 'inset(0% 0% 0% 0%)', duration: reduced ? 0.01 : 1.1, ease: 'power3.out', overwrite: true };
      if (wrap._scale) { from.scale = 1.14; to.scale = 1; }
      gsap.fromTo(img, from, to);
    });
  }

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (finePointer && !reduced && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  MOS.lenis = lenis;
  function scrollNow(y) {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: 'instant' });
    ST.update();
  }
  function scrollSmooth(y) {
    if (lenis) lenis.scrollTo(y, { duration: 1, force: true });
    else window.scrollTo({ top: y, behavior: reduced ? 'instant' : 'smooth' });
  }

  /* ---------- veil + jumps ---------- */
  var veil = $('#veil'), veilBusy = false;
  function veilDo(fn) {
    if (veilBusy) { fn(); return; }
    veilBusy = true;
    gsap.to(veil, { opacity: 1, duration: 0.22, ease: 'power1.in', overwrite: true, onComplete: function () {
      fn();
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        gsap.to(veil, { opacity: 0, duration: 0.38, ease: 'power1.out', overwrite: true, onComplete: function () { veilBusy = false; } });
      }); });
    } });
  }
  function targetY(el) {
    if (el.id === 'top') return 0;
    var pinned = el.id === 'space' || (el.id === 'desk' && growST) || (el.id === 'day' && dayST) || (el.id === 'gallery' && galleryPinned);
    var y = el.getBoundingClientRect().top + window.scrollY - (pinned ? 0 : navH());
    var max = document.documentElement.scrollHeight - innerHeight;
    return Math.max(0, Math.min(y, max));
  }
  function jumpTo(el) {
    if (!el) return;
    closeDrawer();
    var y = targetY(el), dy = Math.abs(y - window.scrollY);
    if (dy < innerHeight * 1.2 && !crossesPin(window.scrollY, y)) { scrollSmooth(y); return; }
    veilDo(function () {
      scrollNow(y);
      var y2 = targetY(el);
      if (Math.abs(y2 - window.scrollY) > 1) scrollNow(y2);
    });
  }
  MOS.jumpTo = jumpTo;
  function crossesPin(a, b) {
    var lo = Math.min(a, b), hi = Math.max(a, b);
    return [growST, spaceST, dayST, galleryST].some(function (st) { return st && st.start < hi && st.end > lo && !(st.start <= lo && st.end >= hi); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-jump]');
    if (!a) return;
    var id = (a.getAttribute('href') || '').slice(1);
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.tourPlan) preselectTeam();
    jumpTo(el);
    history.replaceState(null, '', id === 'top' ? location.pathname : '#' + id);
  });
  function preselectTeam() {}

  /* ---------- nav ---------- */
  var nav = $('#nav'), toTop = $('#toTop');
  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle('is-solid', y > 40);
    toTop.classList.toggle('is-on', y > innerHeight * 0.8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toTop.addEventListener('click', function () { jumpTo($('#top')); });

  var burger = $('#burger'), drawer = $('#drawer');
  function closeDrawer() {
    if (!drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
    waAwayFor('drawer', false);
    if (lenis) lenis.start();
  }
  burger.addEventListener('click', function () {
    var open = !drawer.classList.contains('is-open');
    if (!open) { closeDrawer(); return; }
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    burger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
    waAwayFor('drawer', true);
    if (lenis) lenis.stop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeDrawer(); closeLb(); if (waOpen) waState(false, true); } });
  addEventListener('resize', function () { if (innerWidth > 1080) closeDrawer(); });

  var navLinks = $$('.nav__links a');
  function setActive(id) {
    navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + id); });
  }

  /* ---------- hero ---------- */
  var heroMedia = $('#heroMedia'), heroImgs = {}, heroCurrent = null, heroTimer = null, heroIdx = 0;
  var heroKeys = SLOTS.hero.slice();
  Object.keys(SLOTS.centres).forEach(function (c) { var k = SLOTS.centres[c][0]; if (heroKeys.indexOf(k) < 0) heroKeys.push(k); });
  heroKeys.forEach(function (k, i) {
    var img = document.createElement('img');
    img.alt = ''; img.setAttribute('aria-hidden', 'true');
    if (i === 0) { img.fetchPriority = 'high'; setImg(img, k); }
    heroMedia.appendChild(img); heroImgs[k] = img;
  });
  function heroShow(key) {
    var img = heroImgs[key];
    if (!img || key === heroCurrent) return;
    if (!img.src) setImg(img, key);
    heroCurrent = key;
    whenReady(img).then(function () {
      if (heroCurrent !== key) return;
      Object.keys(heroImgs).forEach(function (k) {
        var el = heroImgs[k];
        if (k === key) gsap.to(el, { opacity: 1, duration: reduced ? 0.01 : 1.4, ease: 'power2.out', overwrite: true });
        else gsap.to(el, { opacity: 0, duration: reduced ? 0.01 : 1.4, ease: 'power2.out', overwrite: true });
      });
      gsap.fromTo(img, { scale: 1.08 }, { scale: 1, duration: 7, ease: 'none', overwrite: false });
      var next = heroImgs[SLOTS.hero[(heroIdx + 1) % SLOTS.hero.length]];
      if (next && !next.src) setImg(next, SLOTS.hero[(heroIdx + 1) % SLOTS.hero.length]);
    });
  }
  function heroAuto() {
    clearInterval(heroTimer);
    if (reduced) return;
    heroTimer = setInterval(function () {
      if (window.scrollY > innerHeight) return;
      heroIdx = (heroIdx + 1) % SLOTS.hero.length;
      heroShow(SLOTS.hero[heroIdx]);
    }, 5500);
  }
  heroShow(SLOTS.hero[0]);

  var CENTRES = {
    cohabitat: { name: 'Cohabitat, Jayalakshmipuram', short: '2nd Floor, BM Habitat Mall, Gokulam Main Road',
      addr: '2nd Floor, BM Habitat Mall, Gokulam Main Rd, 3rd Block, Jayalakshmipuram, Mysuru, Karnataka 570012',
      price: '₹5,000 per desk per month (quoted on myHQ, negotiable)', q: 'BM Habitat Mall, Gokulam Main Rd, Jayalakshmipuram, Mysuru 570012', page: 'coworking-jayalakshmipuram' },
    alpha: { name: 'Alpha, Vijayanagar', short: 'Plot 1348, General Thimmaiah Road, opp. Sadhvidya College',
      addr: 'Plot 1348, General Thimmaiah Rd, Vijayanagar 1st Stage, opp. Sadhvidya College, Mysuru, Karnataka 570017',
      price: '₹5,500 per desk per month (quoted on myHQ, negotiable)', q: '1348 General Thimmaiah Rd, Vijayanagar 1st Stage, Mysuru 570017', page: 'coworking-vijayanagar' },
    magnum: { name: 'Magnum, Kuvempu Nagara', short: 'No 1264, Anandam, Gaganachumbi Double Road',
      addr: 'No 1264, Anandam, 2nd Floor, Gaganachumbi Double Rd, Block K, Kuvempu Nagara, Mysuru, Karnataka 570023',
      price: '₹6,000 per desk per month (quoted on myHQ, negotiable)', q: '1264 Gaganachumbi Double Rd, Kuvempu Nagara, Mysuru 570023', page: 'coworking-kuvempu-nagara' }
  };
  var heroCentreTxt = $('#heroCentre');
  $$('[data-hero-centre]').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = b.dataset.heroCentre;
      $$('[data-hero-centre]').forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on); });
      gsap.fromTo(heroCentreTxt, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35, overwrite: true });
      heroCentreTxt.textContent = CENTRES[c].short;
      heroShow(SLOTS.centres[c][0]);
      heroAuto();
      showCentre(c, true);
    });
  });

  var heroLines = $$('.hero__title .line');
  if (!reduced) gsap.set(heroLines, { yPercent: 110 });
  gsap.set(['.hero__lede', '.hero__actions', '.chips', '.hero__centre'], { opacity: reduced ? 1 : 0 });
  function heroIn() {
    gsap.to(heroLines, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: 0.12, overwrite: true });
    gsap.to(['.hero__lede', '.hero__actions', '.chips', '.hero__centre'], { opacity: 1, y: 0, duration: 0.8, stagger: 0.08, delay: 0.35, ease: 'power2.out', overwrite: true });
    heroAuto();
  }

  /* ---------- hero scroll-out: photo pushes in, copy lifts away ---------- */
  if (!reduced) {
    gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.4 } })
      .fromTo('#heroMedia', { scale: 1, yPercent: 0 }, { scale: 1.18, yPercent: 8, ease: 'none' }, 0)
      .fromTo('.hero__content', { y: 0, opacity: 1 }, { y: -90, opacity: 0, ease: 'power1.in' }, 0)
      .fromTo('.hero__shade', { opacity: 1 }, { opacity: 0.55, ease: 'none' }, 0);
  }

  /* ---------- intro handoff ---------- */
  var introFinished = false;
  function afterIntro() {
    if (introFinished) return;
    introFinished = true;
    document.body.classList.remove('is-intro');
    var intro = $('#intro');
    if (intro) intro.remove();
    if (lenis) lenis.start();
    heroIn();
    waStart();
    ST.refresh();
    if (location.hash && document.getElementById(location.hash.slice(1))) {
      setTimeout(function () { jumpTo(document.getElementById(location.hash.slice(1))); }, 60);
    }
  }
  MOS.afterIntro = afterIntro;
  window.addEventListener('mos:intro-done', afterIntro);
  setTimeout(function () { /* safety net if WebGL or the module fails */
    if (introFinished) return;
    var intro = $('#intro');
    if (intro) gsap.to(intro, { opacity: 0, duration: 0.4, onComplete: afterIntro });
    else afterIntro();
  }, 7000);

  /* ---------- stats strip: count up once ---------- */
  $$('[data-count]').forEach(function (el) {
    var to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    var fmt = function (v) { return pre + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-IN')) + suf; };
    if (reduced) return;
    var o = { v: 0 };
    el.textContent = fmt(0);
    ST.create({ trigger: '.facts', start: 'top 92%', once: true, onEnter: function () {
      gsap.to(o, { v: to, duration: 1.8, ease: 'power3.out', overwrite: true, onUpdate: function () { el.textContent = fmt(o.v); }, onComplete: function () { el.textContent = fmt(to); } });
    } });
  });

  /* ---------- desk: card grows to full screen, headline splits ---------- */
  var growST = null;
  var growPin = $('#growPin'), growCard = $('#growCard'), growImg = $('#growImg');
  var growL1 = $('#growL1'), growL2 = $('#growL2'), growCap = $('#growCap'), growShade = $('.grow__shade');
  growImg.loading = 'eager';
  setImg(growImg, SLOTS.grow, 1600);
  function growInset() {
    var rp = growPin.getBoundingClientRect(), H = rp.height, W = rp.width;
    var gap = Math.max(10, H * 0.025);
    var top = growL1.getBoundingClientRect().bottom - rp.top + gap;
    var bot = rp.bottom - growL2.getBoundingClientRect().top + gap;
    var cardW = Math.min(W * (W < 600 ? 0.84 : 0.6), Math.max(120, H - top - bot) * 1.5, 760);
    var side = Math.max(12, (W - cardW) / 2);
    return 'inset(' + Math.round(top) + 'px ' + Math.round(side) + 'px ' + Math.round(bot) + 'px ' + Math.round(side) + 'px round 24px)';
  }
  if (reduced) {
    $('#desk').classList.add('grow--static');
    gsap.set(growCard, { clipPath: 'inset(0px 0px 0px 0px round 0px)' });
    gsap.set(growImg, { scale: 1 });
    gsap.set([growShade, growCap], { opacity: 1 });
  } else {
    var growTl = gsap.timeline({ defaults: { ease: 'none' } })
      .fromTo(growCard, { clipPath: function () { return growInset(); } }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.7, ease: 'power1.inOut' }, 0)
      .fromTo(growImg, { scale: 1.25 }, { scale: 1, duration: 0.7 }, 0)
      .fromTo(growL1, { xPercent: 0, opacity: 1 }, { xPercent: -75, opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.1)
      .fromTo(growL2, { xPercent: 0, opacity: 1 }, { xPercent: 75, opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.1)
      .fromTo(growShade, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.55)
      .fromTo(growCap, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' }, 0.72)
      .to({}, { duration: 0.16 });
    growST = ST.create({ trigger: '#desk', pin: growPin, start: 'top top', end: function () { return '+=' + Math.round(innerHeight * 1.7); },
      scrub: 0.5, animation: growTl, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 4,
      onToggle: function (self) { waFold(self.isActive); } });
  }

  /* ---------- 3D space pin (scene lives in model3d.js) ---------- */
  var spaceST = ST.create({
    trigger: '#space', pin: '#spacePin', start: 'top top',
    end: function () { return '+=' + Math.round(innerHeight * (innerWidth < 768 ? 4 : 5)); },
    scrub: true, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 3,
    onUpdate: function (self) {
      if (MOS.space) MOS.space.setProgress(self.progress);
      $('#spaceBar').style.transform = 'scaleX(' + self.progress.toFixed(4) + ')';
    },
    onToggle: function (self) { toTop.classList.toggle('is-away', self.isActive && innerWidth < 900); waAwayFor('space', self.isActive && innerWidth < 900); waFold(self.isActive); if (MOS.space) MOS.space.setActive(self.isActive); }
  });
  MOS.spaceST = spaceST;
  MOS.jumpToProgress = function (t) {
    var y = spaceST.start + t * (spaceST.end - spaceST.start);
    veilDo(function () {
      scrollNow(Math.round(y));
      if (MOS.space) MOS.space.snap(t);
    });
  };

  /* ---------- plans + estimator ---------- */
  var RATES = { day: 900, dedicated: 5000 };
  var NAMES = { day: 'Day Pass', hot: 'Hot Desk', dedicated: 'Dedicated Desk', cabin: 'Private Cabin', managed: 'Managed Office' };
  var estPlan = $('#estPlan'), estSeats = $('#estSeats'), estDays = $('#estDays'), estDaysWrap = $('#estDaysWrap');
  var estValue = $('#estValue'), estHint = $('#estHint');
  var inr = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };
  function seats() { var n = parseInt(estSeats.value, 10); if (!(n >= 1)) n = 1; if (n > 200) n = 200; return n; }
  function estimate() {
    var p = estPlan.value, n = seats();
    estDaysWrap.hidden = p !== 'day';
    $('#estDaysOut').textContent = estDays.value + (estDays.value === '1' ? ' day' : ' days');
    var v = null;
    if (p === 'day') v = n * parseInt(estDays.value, 10) * RATES.day;
    else if (p === 'dedicated') v = n * RATES.dedicated;
    estValue.textContent = v ? inr(v) : 'Ask for quote';
    estHint.textContent = v ? 'Starting rate, before taxes. Final quote on visit.' : 'Pricing depends on centre, layout and term. Send us your seat count.';
    $$('.plan').forEach(function (c) { c.classList.toggle('is-on', c.dataset.plan === p); });
    return v;
  }
  estPlan.addEventListener('change', estimate);
  estSeats.addEventListener('input', estimate);
  estSeats.addEventListener('blur', function () { estSeats.value = seats(); estimate(); });
  estDays.addEventListener('input', estimate);
  $('#seatMinus').addEventListener('click', function () { estSeats.value = Math.max(1, seats() - 1); estimate(); });
  $('#seatPlus').addEventListener('click', function () { estSeats.value = Math.min(200, seats() + 1); estimate(); });
  function pickPlan(p) {
    estPlan.value = p; estimate();
    gsap.fromTo(estValue, { y: 8, opacity: 0.3 }, { y: 0, opacity: 1, duration: 0.4, overwrite: true });
  }
  $$('.plan').forEach(function (c) {
    c.addEventListener('click', function () { pickPlan(c.dataset.plan); });
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickPlan(c.dataset.plan); } });
  });
  $('#estimator').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = estimate(), p = estPlan.value;
    var msg = 'Hi MyOfficeSpace, I would like a quote.\nPlan: ' + NAMES[p] + '\nSeats: ' + seats() +
      (p === 'day' ? '\nDays a month: ' + estDays.value : '') +
      '\nWebsite estimate: ' + (v ? inr(v) + ' per month (starting rate)' : 'Ask for quote');
    openWA(msg);
  });
  estimate();
  function openWA(text) {
    var url = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text);
    MOS.lastWA = url;
    window.open(url, '_blank', 'noopener');
  }

  /* ---------- centres ---------- */
  var centreStack = $('#centreStack'), centreToken = 0, mapReady = false, currentCentre = null;
  var centrePanel = $('#centrePanel');
  function fillCentre(c) {
    var d = CENTRES[c];
    $('#centreName').textContent = d.name;
    $('#centreAddr').textContent = d.addr;
    $('#centrePrice').textContent = d.price;
    $('#centreDir').href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d.q);
    $('#centreDir').setAttribute('aria-label', 'Get directions to ' + d.name);
    if (mapReady) $('#centreMap').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(d.q) + '&z=16&output=embed';
    $('#centreMap').title = 'Map of ' + d.name;
    $('#centreMore').href = '/' + d.page;
    $('#centreMore').setAttribute('aria-label', 'Centre details for ' + d.name);
    if (centreStack._tw) centreStack._tw.kill();
    centreStack.innerHTML = '<div class="centre__track"></div>';
    var tr = centreStack.firstChild, keys = SLOTS.centres[c];
    keys.concat(keys).forEach(function (k, i) {
      var f = document.createElement('figure');
      var img = document.createElement('img');
      img.alt = i < keys.length ? d.name + ' workspace photo ' + (i + 1) : '';
      img.dataset.sizes = '(max-width: 900px) 70vw, 34vw';
      f.appendChild(img); tr.appendChild(f);
      img.loading = 'eager'; setImg(img, k, 1400);
    });
    centreStack._tw = gsap.to(tr, { xPercent: -50, duration: reduced ? 0 : 26, ease: 'none', repeat: -1, paused: reduced });
  }
  /* hover (or tap) a photo: the strip pauses and that photo zooms in */
  function stripPause(fig) {
    if (centreStack._tw) centreStack._tw.pause();
    [].forEach.call(centreStack.querySelectorAll('figure'), function (f) { gsap.to(f, { scale: f === fig ? 1.08 : 0.96, opacity: f === fig ? 1 : 0.6, duration: 0.45, ease: 'power2.out', overwrite: 'auto' }); });
  }
  function stripPlay() {
    if (centreStack._tw && !reduced) centreStack._tw.play();
    gsap.to(centreStack.querySelectorAll('figure'), { scale: 1, opacity: 1, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
  }
  centreStack.addEventListener('mouseover', function (e) { var f = e.target.closest('figure'); if (f) stripPause(f); });
  centreStack.addEventListener('mouseleave', stripPlay);
  centreStack.addEventListener('click', function (e) {
    if (finePointer) return;
    var f = e.target.closest('figure');
    if (centreStack._paused === f) { centreStack._paused = null; stripPlay(); } else if (f) { centreStack._paused = f; stripPause(f); }
  });
  function showCentre(c, fromHero) {
    if (c === currentCentre) return;
    currentCentre = c;
    $$('.tab').forEach(function (t) { var on = t.dataset.centre === c; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on); });
    var tok = ++centreToken;
    if (fromHero || !centrePanel._shown) { fillCentre(c); centrePanel._shown = true; return; }
    gsap.to(centrePanel, { opacity: 0, duration: 0.18, overwrite: true, onComplete: function () {
      if (tok !== centreToken) return;
      fillCentre(c);
      gsap.to(centrePanel, { opacity: 1, duration: 0.3, overwrite: true });
    } });
  }
  $$('.tab').forEach(function (t) { t.addEventListener('click', function () { showCentre(t.dataset.centre); }); });
  showCentre('cohabitat');
  new IntersectionObserver(function (en, obs) {
    if (!en[0].isIntersecting) return;
    obs.disconnect(); mapReady = true;
    var d = CENTRES[currentCentre];
    $('#centreMap').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(d.q) + '&z=16&output=embed';
  }, { rootMargin: '400px 0px' }).observe($('#centres'));

  /* ---------- amenities: layered SVG icons ---------- */
  var G = {
    wifi: '<path d="M14 26a14 14 0 0 1 20 0M18 30a8 8 0 0 1 12 0"/><circle cx="24" cy="34" r="2" fill="currentColor"/>',
    ac: '<rect x="11" y="15" width="26" height="10" rx="2"/><path d="M15 21h18M17 30v4M24 30v6M31 30v4"/>',
    cup: '<path d="M14 20h16v8a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M30 22h3a3 3 0 0 1 0 6h-3M18 14c0-2 2-2 2-4M24 14c0-2 2-2 2-4"/>',
    print: '<path d="M17 18v-6h14v6"/><rect x="12" y="18" width="24" height="12" rx="2"/><path d="M17 26h14v10H17z"/>',
    meet: '<rect x="12" y="20" width="24" height="8" rx="2"/><circle cx="16" cy="15" r="3"/><circle cx="24" cy="14" r="3"/><circle cx="32" cy="15" r="3"/><path d="M16 28v6M32 28v6"/>',
    booth: '<rect x="15" y="10" width="18" height="28" rx="3"/><path d="M21 22a3 3 0 0 1 6 0v4h-6z"/>',
    power: '<path d="M26 10l-9 15h7l-2 13 9-15h-7z"/>',
    shield: '<path d="M24 10l11 4v9c0 7-5 12-11 15-6-3-11-8-11-15v-9z"/><path d="M19 24l4 4 7-7"/>',
    park: '<rect x="12" y="12" width="24" height="24" rx="4"/><path d="M20 32V18h5a4 4 0 0 1 0 8h-5"/>',
    plug: '<path d="M20 12v7M28 12v7M16 19h16v6a8 8 0 0 1-16 0zM24 33v5"/>',
    clean: '<path d="M30 10l-6 14M16 28h16l-2 10H18z"/><path d="M14 28h20"/>',
    aid: '<rect x="12" y="15" width="24" height="20" rx="3"/><path d="M20 15v-3h8v3M24 20v10M19 25h10"/>'
  };
  var AMEN = [['wifi', 'High-speed Wi-Fi'], ['ac', 'Air conditioning'], ['cup', 'Pantry with tea and coffee'], ['print', 'Printer'],
    ['meet', 'Meeting rooms'], ['booth', 'Phone booths'], ['power', 'Power backup'], ['shield', 'Security personnel'],
    ['park', '2W and 4W parking'], ['plug', 'Charging points'], ['clean', 'Office cleaning'], ['aid', 'First aid and fire safety']];
  var amenGrid = $('#amenGrid');
  amenGrid.innerHTML = AMEN.map(function (a) {
    return '<li class="amen__item"><svg viewBox="0 0 48 48" aria-hidden="true">' +
      '<rect class="l1" x="7" y="9" width="36" height="36" rx="9" fill="#c9952f" opacity=".35"/>' +
      '<rect class="l2" x="4" y="4" width="36" height="36" rx="9" fill="#1b5a46" stroke="rgba(255,255,255,.18)"/>' +
      '<g class="l3" transform="translate(-2 -2)" fill="none" stroke="#f5f0e6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + G[a[0]] + '</g>' +
      '</svg><p>' + a[1] + '</p></li>';
  }).join('');
  if (!reduced) {
    var items = $$('.amen__item');
    gsap.set(items, { opacity: 0, y: 24 });
    gsap.set($$('.l1', amenGrid), { x: -8, y: 8, opacity: 0 });
    gsap.set($$('.l2', amenGrid), { scale: 0.6, transformOrigin: '50% 50%', opacity: 0 });
    gsap.set($$('.l3', amenGrid), { y: -10, opacity: 0 });
    ST.create({ trigger: amenGrid, start: 'top 85%', once: true, onEnter: function () {
      items.forEach(function (it, i) {
        var tl = gsap.timeline({ delay: i * 0.08 });
        tl.to(it, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' })
          .to($('.l1', it), { x: 0, y: 0, opacity: 0.35, duration: 0.45, ease: 'power2.out' }, 0.1)
          .to($('.l2', it), { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' }, 0.18)
          .to($('.l3', it), { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' }, 0.32);
      });
    } });
  }

  /* ---------- a day at MyOfficeSpace: pinned story ---------- */
  var dayST = null;
  var dayMedia = $('#dayMedia'), daySteps = $$('.day__step'), dayImgs = [], dayTicks = $$('.day__ticks li');
  SLOTS.day.forEach(function (k, i) {
    var im = document.createElement('img');
    im.alt = i === 0 ? 'Coworking desks in the morning' : '';
    im.loading = 'eager'; im.dataset.sizes = '(max-width: 900px) 92vw, 50vw';
    setImg(im, k, 1600);
    dayMedia.appendChild(im); dayImgs.push(im);
  });
  function dayTick(i) { dayTicks.forEach(function (t, j) { t.classList.toggle('is-on', j <= i); }); }
  dayTick(0);
  if (reduced) {
    gsap.set(dayImgs, { clipPath: 'circle(75% at 50% 50%)' });
    gsap.set(daySteps, { opacity: 0 }); gsap.set(daySteps[3], { opacity: 1 }); gsap.set('#dayBar', { scaleX: 1 }); dayTick(3);
  } else {
    gsap.set(dayImgs, { clipPath: 'circle(0% at 50% 50%)' }); gsap.set(dayImgs[0], { clipPath: 'circle(75% at 50% 50%)' });
    gsap.set(daySteps, { opacity: 0, y: 40 }); gsap.set(daySteps[0], { opacity: 1, y: 0 });
    var dayTl = gsap.timeline({ defaults: { ease: 'none' } });
    dayTl.fromTo('#dayBar', { scaleX: 0 }, { scaleX: 1, duration: 4 }, 0);
    for (var di = 1; di < daySteps.length; di++) {
      var at = di - 0.2;
      dayTl.fromTo(dayImgs[di], { clipPath: 'circle(0% at 50% 50%)', scale: 1.15 }, { clipPath: 'circle(75% at 50% 50%)', scale: 1, duration: 0.7, ease: 'power2.inOut' }, at)
        .to(daySteps[di - 1], { opacity: 0, y: -40, duration: 0.3, ease: 'power1.in' }, at)
        .fromTo(daySteps[di], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, at + 0.28);
    }
    dayST = ST.create({ trigger: '#day', pin: '#dayPin', start: 'top top', end: function () { return '+=' + Math.round(innerHeight * 3); },
      scrub: 0.5, animation: dayTl, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 2,
      onToggle: function (self) { waFold(self.isActive); },
      onUpdate: function (self) { dayTick(Math.min(3, Math.floor(self.progress * 4 + 0.05))); } });
  }

  /* ---------- before / after ---------- */
  var ba = $('#ba'), baBefore = $('#baBefore'), baHandle = $('#baHandle'), baDrag = false;
  prepReveal($('.ba__after'), SLOTS.studioAfter, true, 2400);
  function baSet(p) {
    p = Math.max(0, Math.min(100, p));
    baBefore.style.clipPath = 'inset(0 ' + (100 - p) + '% 0 0)';
    baHandle.style.left = p + '%';
    baHandle.setAttribute('aria-valuenow', Math.round(p));
    baHandle._p = p;
  }
  function baFromEvent(e) { var r = ba.getBoundingClientRect(); baSet((e.clientX - r.left) / r.width * 100); }
  baSet(50);
  baHandle.addEventListener('pointerdown', function (e) { baDrag = true; baHandle.setPointerCapture(e.pointerId); e.preventDefault(); });
  baHandle.addEventListener('pointermove', function (e) { if (baDrag) baFromEvent(e); });
  baHandle.addEventListener('pointerup', function () { baDrag = false; });
  baHandle.addEventListener('pointercancel', function () { baDrag = false; });
  ba.addEventListener('click', function (e) { if (e.target !== baHandle && !baHandle.contains(e.target)) baFromEvent(e); });
  baHandle.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { baSet(baHandle._p - 5); e.preventDefault(); }
    if (e.key === 'ArrowRight') { baSet(baHandle._p + 5); e.preventDefault(); }
  });

  /* ---------- gallery ---------- */
  var track = $('#galleryTrack'), gKeys = SLOTS.gallery;
  track.innerHTML = gKeys.map(function (k, i) {
    var cap = (SLOTS.captions || {})[k] || '';
    return '<button type="button" class="gallery__item" data-i="' + i + '" aria-label="Open photo: ' + cap + '"><img alt="' + cap + '" data-sizes="(max-width: 767px) 80vw, 36vw"><span class="gallery__cap"><b>' + String(i + 1).padStart(2, '0') + '</b>' + cap + '</span></button>';
  }).join('');
  var gItems = $$('.gallery__item', track), gCount = $('#galleryCount');
  /* photos load eagerly and are visible as soon as decoded: nothing waits on a viewport reveal inside the pin */
  gItems.forEach(function (b, i) { var gi = b.querySelector('img'); gi.loading = 'eager'; setImg(gi, gKeys[i], 1000); });
  /* warm the cache for the lightbox once the page is idle */
  setTimeout(function () { gKeys.forEach(function (k) { var im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = window.MOS_IMG(IMGS[k][0], 1200); }); }, 2500);
  /* depth fly-through: each photo starts far away, travels along z towards the viewer and fades out as it passes */
  var SPOTS = [[-0.24, -0.04], [0.26, 0.06], [-0.02, -0.02], [0.28, -0.08], [-0.27, 0.08], [0.06, 0.04], [-0.22, -0.08], [0.24, 0.08], [0, 0]];
  var G_N = gItems.length, G_W = 2.6, G_LEAD = G_W * 0.45, G_END = G_N - 1 + G_W * 0.62, Z0 = -3200, Z1 = 820;
  var gLastIdx = -1;
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function galleryRender(p) {
    var pos = G_LEAD + p * (G_END - G_LEAD), narrow = innerWidth < 768;
    var sx = innerWidth * (narrow ? 0.55 : 1), sy = innerHeight * (narrow ? 0.7 : 1);
    gItems.forEach(function (it, i) {
      var l = (pos - i) / G_W;
      if (l <= 0 || l >= 1) { if (it._vis !== false) { gsap.set(it, { opacity: 0, zIndex: 0 }); it.style.pointerEvents = 'none'; it._vis = false; } return; }
      var o = smooth(0, 0.2, l) * (1 - smooth(0.74, 0.94, l));
      var spot = SPOTS[i % SPOTS.length];
      gsap.set(it, { xPercent: -50, yPercent: -50, x: spot[0] * sx, y: spot[1] * sy, z: Z0 + l * (Z1 - Z0), rotationY: -spot[0] * 18, opacity: o, zIndex: Math.round(l * 100) + 1, force3D: true });
      it.style.pointerEvents = o > 0.45 ? 'auto' : 'none';
      it._vis = true;
    });
    var idx = Math.max(0, Math.min(G_N - 1, Math.round(pos - G_W * 0.55)));
    if (idx !== gLastIdx) { gLastIdx = idx; gCount.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(G_N).padStart(2, '0'); }
  }
  var galleryST = null, galleryPinned = false;
  if (reduced) {
    $('#gallery').classList.add('gallery--static');
    $('.gallery__hint').hidden = true;
  } else {
    galleryPinned = true;
    var gProxy = { p: 0 };
    galleryRender(0);
    var galleryTween = gsap.to(gProxy, { p: 1, ease: 'none', onUpdate: function () { galleryRender(gProxy.p); } });
    galleryST = ST.create({ trigger: '#gallery', pin: '#galleryPin', start: 'top top', end: function () { return '+=' + Math.round(innerHeight * G_N * 0.6); },
      scrub: 0.6, animation: galleryTween, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 1,
      onToggle: function (self) { waFold(self.isActive); },
      onRefresh: function () { galleryRender(gProxy.p); } });
  }

  /* lightbox */
  var lb = $('#lightbox'), lbImg = $('#lbImg'), lbI = 0, lbLast = null;
  function lbShow(i) {
    lbI = (i + gKeys.length) % gKeys.length;
    setImg(lbImg, gKeys[lbI], 2400);
    [lbI + 1, lbI - 1].forEach(function (j) { var k = gKeys[(j + gKeys.length) % gKeys.length]; var im = new Image(); im.src = window.MOS_IMG(IMGS[k][0], 2400); });
    $('#lbCount').textContent = (lbI + 1) + ' / ' + gKeys.length;
    gsap.fromTo(lbImg, { opacity: 0 }, { opacity: 1, duration: 0.3, overwrite: true });
  }
  function openLb(i) {
    lbLast = document.activeElement;
    lb.hidden = false; lbShow(i);
    waAwayFor('lb', true);
    if (lenis) lenis.stop();
    document.body.style.overflow = 'hidden';
    $('#lbClose').focus();
  }
  function closeLb() {
    if (lb.hidden) return;
    lb.hidden = true;
    waAwayFor('lb', false);
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    if (lbLast) lbLast.focus({ preventScroll: true });
  }
  track.addEventListener('click', function (e) { var b = e.target.closest('.gallery__item'); if (b) openLb(+b.dataset.i); });
  $('#lbClose').addEventListener('click', closeLb);
  $('#lbPrev').addEventListener('click', function () { lbShow(lbI - 1); });
  $('#lbNext').addEventListener('click', function () { lbShow(lbI + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'ArrowLeft') lbShow(lbI - 1);
    if (e.key === 'ArrowRight') lbShow(lbI + 1);
  });
  var sx = null, sy = null;
  lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) lbShow(lbI + (dx < 0 ? 1 : -1));
    sx = null;
  });

  /* ---------- floating WhatsApp card (QR on desktop, button on touch) ---------- */
  var waEl = $('#wa'), waCard = $('#waCard'), waBubble = $('#waBubble'), waOpen = false, waStarted = false, waAwayKeys = {}, waAutoT = null;
  var waTouch = matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
  gsap.set([waCard, waBubble], { autoAlpha: 0 });
  function waStore(v) { try { sessionStorage.setItem('mosWa', v); } catch (e) {} }
  function waRead() { try { return sessionStorage.getItem('mosWa'); } catch (e) { return null; } }
  function waState(open, user) {
    clearTimeout(waAutoT);
    waOpen = open;
    waBubble.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      gsap.to(waBubble, { autoAlpha: 0, scale: 0.6, duration: 0.2, ease: 'power2.in', overwrite: true });
      gsap.fromTo(waCard, { autoAlpha: 0, y: 18, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: reduced ? 0.01 : 0.5, ease: 'back.out(1.5)', overwrite: true });
      if (user) waStore('open');
    } else {
      gsap.to(waCard, { autoAlpha: 0, y: 12, scale: 0.94, duration: 0.25, ease: 'power2.in', overwrite: true });
      gsap.fromTo(waBubble, { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: reduced ? 0.01 : 0.45, delay: 0.15, ease: 'back.out(2)', overwrite: true });
      if (user) { waStore('closed'); if (document.activeElement === $('#waClose')) waBubble.focus({ preventScroll: true }); }
    }
  }
  function waFold(active) { if (active && waOpen && waStarted) waState(false); }
  function waAwayFor(key, on) {
    waAwayKeys = waAwayKeys || {};
    waAwayKeys[key] = on;
    if (!waStarted) return;
    var away = Object.keys(waAwayKeys).some(function (k) { return waAwayKeys[k]; });
    waEl.classList.toggle('is-away', away);
    gsap.to(waEl, { autoAlpha: away ? 0 : 1, duration: 0.25, overwrite: true });
  }
  function waStart() {
    setTimeout(function () {
      waStarted = true;
      waAwayFor('init', false);
      var inPin = [growST, spaceST, dayST, galleryST].some(function (st) { return st && st.isActive; });
      if (waRead() === 'closed' || inPin) { waState(false); return; }
      waState(true);
      /* on phones the card collapses to the bubble on its own so it never sits over the page */
      if (waTouch.matches && waRead() !== 'open') waAutoT = setTimeout(function () { if (waOpen) waState(false); }, 9000);
    }, 3000);
  }
  waCard.addEventListener('pointerdown', function () { clearTimeout(waAutoT); });
  $('#waClose').addEventListener('click', function () { waState(false, true); });
  waBubble.addEventListener('click', function () { waState(true, true); });

  /* ---------- tour form ---------- */
  var form = $('#tourForm'), err = $('#tourErr');
  var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  var todayStr = today.toISOString().slice(0, 10);
  form.date.min = todayStr;
  preselectTeam = function () { if (!form.team.value) form.team.value = '16 to 50'; };
  function bad(el, on) { el.closest('.field').classList.toggle('is-bad', on); }
  form.addEventListener('input', function (e) { if (e.target.closest('.field')) bad(e.target, false); err.textContent = ''; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var problems = [], first = null;
    var name = form.name.value.trim(), phone = form.phone.value.replace(/\D/g, '');
    if (phone.length === 12 && phone.indexOf('91') === 0) phone = phone.slice(2);
    if (phone.length === 11 && phone[0] === '0') phone = phone.slice(1);
    function check(ok, el, msg) { bad(el, !ok); if (!ok) { problems.push(msg); if (!first) first = el; } }
    check(name.length >= 2, form.name, 'your name');
    check(!!form.team.value, form.team, 'team size');
    check(!!form.centre.value, form.centre, 'a centre');
    check(!!form.date.value && form.date.value >= todayStr && new Date(form.date.value).getDay() !== 0, form.date, 'a date from today, Monday to Saturday');
    check(/^[6-9]\d{9}$/.test(phone), form.phone, 'a valid 10 digit mobile number');
    if (problems.length) { err.textContent = 'Please add ' + problems.join(', ') + '.'; first.focus(); return; }
    err.textContent = '';
    var d = new Date(form.date.value);
    var nice = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    openWA('Hi MyOfficeSpace, I would like to book a tour.\nName: ' + name +
      (form.company.value.trim() ? '\nCompany: ' + form.company.value.trim() : '') +
      '\nTeam size: ' + form.team.value + '\nCentre: ' + form.centre.value + '\nDate: ' + nice + '\nPhone: ' + phone);
  });


  /* ---------- solutions: hover or tap a row, the photo crossfades ---------- */
  var SOL_IMG = ['freelance', 'startup', 'growing', 'enterprise', 'fitout'];
  var solMedia = $('#solMedia'), solBtns = $$('#solList button'), solImgs = [];
  SOL_IMG.forEach(function (k, i) {
    var im = document.createElement('img'); im.alt = ''; im.loading = 'eager';
    im.dataset.sizes = '(max-width: 900px) 92vw, 50vw';
    setImg(im, k, 1600); gsap.set(im, { opacity: i ? 0 : 1 });
    solMedia.appendChild(im); solImgs.push(im);
  });
  var solCur = 0;
  function solShow(i) {
    if (i === solCur) return; solCur = i;
    solBtns.forEach(function (b, j) { var on = j === i; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    solImgs.forEach(function (im, j) {
      gsap.to(im, { opacity: j === i ? 1 : 0, scale: j === i ? 1 : 1.04, duration: 0.6, ease: 'power2.out', overwrite: true });
    });
  }
  solBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { solShow(i); });
    if (finePointer) b.addEventListener('mouseenter', function () { solShow(i); });
  });

  /* ---------- ticker ---------- */
  if (!reduced) gsap.to('#ticker', { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });

  /* ---------- why cards + compare rows ---------- */
  if (!reduced) {
    gsap.from('.why__card', { y: 40, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.why__cards', start: 'top 85%', once: true } });
    gsap.from('.cmp__row', { x: -24, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power2.out', scrollTrigger: { trigger: '.cmp__table', start: 'top 85%', once: true } });
    gsap.from('.how__steps li', { y: 30, opacity: 0, duration: 0.7, stagger: 0.12, ease: 'power2.out', scrollTrigger: { trigger: '.how__steps', start: 'top 85%', once: true } });
  }
  /* FAQ: only one open at a time, refresh pins after height changes */
  $$('.faq details').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) $$('.faq details').forEach(function (o) { if (o !== d) o.open = false; });
      softRefresh();
    });
  });

  /* ---------- section reveals + active nav ---------- */
  $$('[data-section]').forEach(function (s) {
    ST.create({ trigger: s, start: 'top 45%', end: 'bottom 45%', onToggle: function (self) { if (self.isActive) setActive(s.id); } });
  });
  if (!reduced) {
    $$('.sec-head, .studio__copy, .tour__copy, .pass, .est').forEach(function (el) {
      gsap.from(el, { opacity: 0, y: 36, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    gsap.from('.plan', { opacity: 0, y: 30, duration: 0.7, stagger: 0.07, ease: 'power2.out', scrollTrigger: { trigger: '#planGrid', start: 'top 88%', once: true } });
    gsap.from('.foot__word', { yPercent: 30, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.foot', start: 'top 90%', once: true } });
  }

  /* ---------- refresh after fonts and images ---------- */
  var refreshT;
  function softRefresh() { clearTimeout(refreshT); refreshT = setTimeout(function () { ST.refresh(); }, 120); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(softRefresh);
  window.addEventListener('load', softRefresh);
  var lastW = innerWidth;
  window.addEventListener('resize', function () { if (innerWidth !== lastW) { lastW = innerWidth; softRefresh(); } });
})();
