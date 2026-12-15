/* Centre landing pages. Light: GSAP + ScrollTrigger, no Lenis, no 3D. */
(function () {
  'use strict';
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  var IMGS = window.MOS_IMAGES, SLOTS = window.MOS_SLOTS;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var WA = '919000000000'; /* placeholder WhatsApp number */
  var key = document.body.dataset.centre;
  var yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

  var PH = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#e7dcc8"/></svg>');
  function setImg(img, k, w, sizes) {
    var list = (IMGS[k] || []).map(function (u) { return window.MOS_IMG(u, w); }), i = 0;
    img.referrerPolicy = 'no-referrer'; img.decoding = 'async'; img.loading = 'eager';
    img.onerror = function () { img.removeAttribute('srcset'); i++; if (i < list.length) img.src = list[i]; else { img.onerror = null; img.src = PH; } };
    if (list.length && w < 2400) { img.srcset = list[0] + ' ' + w + 'w, ' + window.MOS_IMG(IMGS[k][0], 2400) + ' 2400w'; img.sizes = sizes || '100vw'; }
    img.src = list.length ? list[0] : PH;
  }
  var keys = SLOTS.centres[key] || [];
  setImg($('#cpHeroImg'), keys[0], 1600, '100vw');
  var grid = $('#cpPhotos');
  keys.forEach(function (k, i) {
    var f = document.createElement('figure'), im = document.createElement('img');
    im.alt = (SLOTS.captions && SLOTS.captions[k]) || 'Workspace photo';
    f.appendChild(im); grid.appendChild(f);
    setImg(im, k, 1200, i === 0 ? '(max-width: 767px) 92vw, 60vw' : '(max-width: 767px) 92vw, 30vw');
  });

  /* nav, drawer, back to top */
  var nav = $('#nav'), toTop = $('#toTop'), burger = $('#burger'), drawer = $('#drawer');
  function onScroll() { var y = window.scrollY; nav.classList.toggle('is-solid', y > 40); toTop.classList.toggle('is-on', y > innerHeight * 0.8); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' }); });
  function setDrawer(open) {
    drawer.classList.toggle('is-open', open); drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false'); document.body.classList.toggle('drawer-open', open);
  }
  burger.addEventListener('click', function () { setDrawer(!drawer.classList.contains('is-open')); });
  drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setDrawer(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') setDrawer(false); });
  addEventListener('resize', function () { if (innerWidth > 1080) setDrawer(false); });
  /* in-page links land below the fixed nav */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a) return;
    var el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return;
    e.preventDefault();
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - nav.offsetHeight, behavior: reduced ? 'instant' : 'smooth' });
  });

  /* FAQ: one open at a time */
  $$('.faq details').forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) $$('.faq details').forEach(function (o) { if (o !== d) o.open = false; }); ST.refresh(); }); });

  /* motion */
  if (!reduced) {
    gsap.from('.cp-hero .line', { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: 0.12 });
    gsap.from(['.cp-crumbs', '.cp-hero .eyebrow', '.cp-hero__addr', '.cp-facts > div'], { opacity: 0, y: 18, duration: 0.8, stagger: 0.07, delay: 0.3, ease: 'power2.out' });
    gsap.to('.cp-hero__media', { scale: 1.15, ease: 'none', scrollTrigger: { trigger: '.cp-hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.from('.cp-photos figure', { opacity: 0, y: 40, duration: 0.9, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.cp-photos', start: 'top 85%', once: true } });
    $$('.sec-head, .cp-where__grid > div, .faq, .cp-others, .tour__copy, .pass').forEach(function (el) {
      gsap.from(el, { opacity: 0, y: 32, duration: 0.85, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    gsap.from('.cp-plan', { opacity: 0, y: 28, duration: 0.7, stagger: 0.07, ease: 'power2.out', scrollTrigger: { trigger: '.cp-plan-grid', start: 'top 88%', once: true } });
    gsap.from('.cp-amen__list li', { opacity: 0, x: -16, duration: 0.5, stagger: 0.04, ease: 'power2.out', scrollTrigger: { trigger: '.cp-amen__list', start: 'top 88%', once: true } });
  }

  /* tour form, same rules as the home page */
  var form = $('#tourForm'), err = $('#tourErr');
  var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  var todayStr = today.toISOString().slice(0, 10); form.date.min = todayStr;
  function bad(el, on) { el.closest('.field').classList.toggle('is-bad', on); }
  form.addEventListener('input', function (e) { if (e.target.closest('.field')) bad(e.target, false); err.textContent = ''; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var problems = [], first = null, name = form.name.value.trim(), phone = form.phone.value.replace(/\D/g, '');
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
    var nice = new Date(form.date.value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    var msg = 'Hi MyOfficeSpace, I would like to book a tour.\nName: ' + name + (form.company.value.trim() ? '\nCompany: ' + form.company.value.trim() : '') +
      '\nTeam size: ' + form.team.value + '\nCentre: ' + form.centre.value + '\nDate: ' + nice + '\nPhone: ' + phone;
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  addEventListener('load', function () { ST.refresh(); });
})();
