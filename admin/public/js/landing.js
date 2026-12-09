// UtiliTrack landing page behaviour: sticky nav, mobile menu, active link, scroll reveal.
// Plain JavaScript, no libraries. Used only by landing.html.
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  var header = document.getElementById('siteHeader');
  var toggle = document.getElementById('navToggle');
  var menu = document.getElementById('navMenu');
  var backdrop = document.getElementById('navBackdrop');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link[data-section]'));

  // ---- header background once the page is scrolled ----
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- mobile menu ----
  function setMenu(open) {
    menu.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    backdrop.hidden = !open;
  }
  toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  backdrop.addEventListener('click', function () { setMenu(false); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 961px)').addEventListener('change', function (mq) { if (mq.matches) setMenu(false); });

  // ---- highlight the nav item for the section in view ----
  // "roles" sits between How It Works and Contact, so it keeps How It Works highlighted.
  var sectionToLink = { roles: 'how-it-works' };
  var sections = Array.prototype.slice.call(document.querySelectorAll('main section[id]'));
  function setActive(id) {
    id = sectionToLink[id] || id;
    navLinks.forEach(function (a) {
      var on = a.dataset.section === id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  function updateActive() {
    var line = window.innerHeight * 0.35;
    var current = sections[0].id;
    sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) current = s.id; });
    // At the very bottom, the last section is the active one.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections[sections.length - 1].id;
    setActive(current);
  }
  window.addEventListener('scroll', updateActive, { passive: true });
  window.addEventListener('resize', updateActive);
  updateActive();

  // ---- reveal elements as they scroll into view ----
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      // small stagger for siblings in the same grid
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.transitionDelay = Math.min(idx, 6) * 70 + 'ms';
      el.classList.add('in');
      // clear the delay afterwards so hover effects stay instant
      setTimeout(function () { el.style.transitionDelay = ''; }, 1400);
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(function (el) { io.observe(el); });
})();