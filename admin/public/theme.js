// UtiliTrack Admin: light / dark theme.
// Loaded as a normal (non-module) script in <head> so the saved theme is applied
// before the page paints, with no flash of the wrong colors.
// The choice is saved in localStorage and shared by every admin page.
(function () {
  var KEY = 'utilitrack.theme';
  var root = document.documentElement;

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function preferred() {
    var s = saved();
    if (s === 'light' || s === 'dark') return s;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncButtons(theme) {
    var btns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i += 1) {
      var dark = theme === 'dark';
      btns[i].setAttribute('aria-pressed', String(dark));
      btns[i].setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      btns[i].setAttribute('title', dark ? 'Light mode' : 'Dark mode');
    }
  }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F1C24' : '#F7FAF9');
    syncButtons(theme);
  }
  function set(theme) {
    try { localStorage.setItem(KEY, theme); } catch (e) { /* private mode: still switch for this page */ }
    apply(theme);
  }
  function toggle() {
    set(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  }

  apply(preferred());

  // Any element with data-theme-toggle switches the theme (also ones added later by nav.js).
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (btn) { e.preventDefault(); e.stopPropagation(); toggle(); }
  }, true);
  document.addEventListener('DOMContentLoaded', function () { syncButtons(root.getAttribute('data-theme')); });
  // Keep other open admin tabs in step.
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) apply(e.newValue);
  });

  window.UtiliTheme = { get: function () { return root.getAttribute('data-theme'); }, set: set, toggle: toggle, sync: function () { syncButtons(root.getAttribute('data-theme')); } };
})();
