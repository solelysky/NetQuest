(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var state = { page: 1, result: 'all' };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function fmtTime(sec) {
    if (sec === null || sec === undefined) return '–';
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
           d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function starsCell(n) {
    var td = el('td');
    var s = el('span', 'stars');
    s.setAttribute('aria-label', n + ' of 3 stars');
    for (var i = 1; i <= 3; i++) s.appendChild(el('span', i <= n ? '' : 'off', '★'));
    td.appendChild(s);
    return td;
  }

  function render(d) {
    var body = $('#historyBody');
    body.textContent = '';

    if (!d.rows.length) {
      var tr = el('tr'), td = el('td', 'empty');
      td.colSpan = 9;
      td.appendChild(document.createTextNode(
        d.result === 'all' ? 'No attempts yet. ' : 'No ' + d.result + ' attempts. '));
      if (d.result === 'all') {
        var a = el('a', '', 'Start your first challenge!');
        a.href = 'challenges.html';
        td.appendChild(a);
      }
      tr.appendChild(td); body.appendChild(tr);
    }

    d.rows.forEach(function (r) {
      var tr = el('tr');
      function cell(label, node) { node.setAttribute('data-label', label); tr.appendChild(node); }
      cell('Date', el('td', '', fmtDate(r.date)));
      cell('Level', el('td', '', String(r.level)));
      cell('Challenge', el('td', 'main', r.title));
      cell('Topic', el('td', '', r.topic));
      var res = el('td'); res.appendChild(el('span', 'pill ' + (r.result === 'Solved' ? 'ok' : 'no'), r.result)); cell('Result', res);
      cell('Stars', starsCell(r.stars));
      cell('Time', el('td', 'r', fmtTime(r.timeSeconds)));
      cell('Accuracy', el('td', 'r', r.accuracy + '%'));
      cell('XP', el('td', 'r', (r.xp > 0 ? '+' : '') + r.xp));
      body.appendChild(tr);
    });

    $('#summary').textContent = d.total + (d.total === 1 ? ' attempt' : ' attempts');
    $('#pageInfo').textContent = 'Page ' + d.page + ' of ' + d.pages;
    $('#prev').disabled = d.page <= 1;
    $('#next').disabled = d.page >= d.pages;
    state.page = d.page;

    $('#error').classList.add('hidden');
    $('#content').classList.remove('hidden');
  }

  function load() {
    var url = '/api/history?page=' + state.page + '&result=' + state.result;
    fetch(url, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { window.location.href = 'index.html'; return null; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) { if (data) render(data); })
      .catch(function (err) {
        console.error('History failed to load:', err);
        $('#content').classList.add('hidden');
        $('#error').classList.remove('hidden');
      });
  }

  // show the player's name in the navbar (same call the dashboard uses)
  fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var name = d && (d.username || (d.user && d.user.username));
      if (name && window.NetQuestNav) window.NetQuestNav.setUser(name);
    })
    .catch(function () {});

  document.querySelectorAll('.filters button').forEach(function (b) {
    b.addEventListener('click', function () {
      state.result = b.getAttribute('data-result');
      state.page = 1;
      document.querySelectorAll('.filters button').forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      load();
    });
  });
  $('#prev').addEventListener('click', function () { state.page -= 1; load(); });
  $('#next').addEventListener('click', function () { state.page += 1; load(); });
  $('#retry').addEventListener('click', load);
  load();
})();