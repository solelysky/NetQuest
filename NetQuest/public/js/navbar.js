/**
 * NetQuest shared navbar.
 *
 * On any page add, right after <body>:
 *     <div id="site-nav" data-active="dashboard"></div>
 *     <script src="js/navbar.js"></script>
 * data-active = dashboard | challenges   (highlights that link)
 *
 * To show the player's name:   NetQuestNav.setUser('PacketHunter_21');
 * To add or rename a link, edit the LINKS list below. Every page updates.
 */
(function () {
  'use strict';
  var host = document.getElementById('site-nav');
  if (!host) return;

  var LINKS = [
    { key: 'dashboard',   label: 'Dashboard',   href: 'dashboard.html' },
    { key: 'challenges',  label: 'Challenges',  href: 'challenges.html' },
    { key: 'leaderboard', label: 'Leaderboard', href: 'dashboard.html#leaderboard' },
    { key: 'history',     label: 'History',     href: 'dashboard.html#history' }
  ];
  var SIGN_OUT_URL = 'index.html';
  var MOBILE = window.matchMedia('(max-width: 768px)'); // keep in sync with base.css

  var active = host.getAttribute('data-active') || '';
  var links = LINKS.map(function (l) {
    return '<a href="' + l.href + '"' + (l.key === active ? ' aria-current="page"' : '') + '>' + l.label + '</a>';
  }).join('');

  host.innerHTML =
    '<header class="nb">' +
      '<div class="nb-in container">' +
        '<a class="nb-logo" href="dashboard.html" aria-label="NetQuest dashboard">' +
          '<svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true">' +
            '<rect width="48" height="48" rx="11" fill="#0a9b4a"/>' +
            '<path d="M14 35V13l20 22V13" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<g fill="#000" stroke="#fff" stroke-width="2.5"><circle cx="14" cy="13" r="4.2"/><circle cx="14" cy="35" r="4.2"/><circle cx="34" cy="13" r="4.2"/><circle cx="34" cy="35" r="4.2"/></g>' +
          '</svg><span>Net<b>Quest</b></span>' +
        '</a>' +
        '<button class="nb-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nb-menu">' +
          '<span class="nb-bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '</button>' +
        '<div class="nb-menu" id="nb-menu">' +
          '<nav class="nb-links" aria-label="Main">' + links + '</nav>' +
          '<div class="nb-user" hidden>' +
            '<span class="nb-avatar" aria-hidden="true"></span>' +
            '<span class="nb-name"></span>' +
            '<a class="nb-out" href="' + SIGN_OUT_URL + '">Sign out</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</header>';

  host.querySelector('.nb-out').addEventListener('click', function (e) {
    e.preventDefault();
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      .catch(function () {})
      .then(function () { window.location.href = SIGN_OUT_URL; });
  });

  var nb = host.querySelector('.nb');
  var toggle = host.querySelector('.nb-toggle');
  var menu = host.querySelector('.nb-menu');

  function setOpen(open) {
    nb.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  toggle.addEventListener('click', function () { setOpen(!nb.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', function (e) { if (!nb.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nb.classList.contains('open')) { setOpen(false); toggle.focus(); }
  });
  function onViewport(e) { if (!e.matches) setOpen(false); }   // back to desktop: reset
  if (MOBILE.addEventListener) MOBILE.addEventListener('change', onViewport);
  else MOBILE.addListener(onViewport);

  window.NetQuestNav = {
    setUser: function (name) {
      var box = host.querySelector('.nb-user');
      box.hidden = false;
      host.querySelector('.nb-avatar').textContent = String(name).charAt(0).toUpperCase();
      host.querySelector('.nb-name').textContent = name;
    },
    close: function () { setOpen(false); }
  };
})();
