(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  // Count a number up from 0 (skipped when the person prefers reduced motion)
  function countUp(node, to, suffix, fmt) {
    suffix = suffix || '';
    var show = function (v) { node.textContent = (fmt ? v.toLocaleString() : v) + suffix; };
    if (reduce || to === 0) { show(to); return; }
    var start = null, dur = 800;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      show(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- Render ---------- */
  function render(d) {
    var p = d.player, g = d.progress;

    if (window.NetQuestNav) window.NetQuestNav.setUser(p.username);
    $('#heroName').textContent = p.username;
    $('#rankTitle').textContent = p.rank;
    $('#level').textContent = p.level;
    $('#nextLevel').textContent = p.level + 1;
    $('#xpInto').textContent = p.xpIntoLevel.toLocaleString();
    $('#xpNeed').textContent = p.xpPerLevel.toLocaleString();
    $('#nextChallenge').textContent = g.nextChallenge;
    var pct = Math.round((p.xpIntoLevel / p.xpPerLevel) * 100);
    $('#xpBar').setAttribute('aria-valuenow', pct);
    setTimeout(function () { $('#xpFill').style.width = pct + '%'; }, 60);

    countUp($('#statXp'), p.xp, '', true);
    $('#statXpSub').textContent = 'Level ' + p.level + ' · ' + p.rank;
    countUp($('#statAcc'), g.averageAccuracy, '%');
    $('#statDone').textContent = g.completed + '/' + g.total;
    $('#statDoneSub').textContent = Math.round((g.completed / g.total) * 100) + '% of the game complete';
    $('#statStars').textContent = p.stars + '/' + p.starsMax;

    renderTopics(d.topics);
    drawTrend(d.trend);
    renderHistory(d.history);
    renderBoard(d.leaderboard);
    renderBadges(d.achievements);

    $('#error').classList.add('hidden');
    $('#content').classList.remove('hidden');
  }

  function renderTopics(topics) {
    var box = $('#topics');
    box.textContent = '';
    topics.forEach(function (t) {
      var row = el('div', 'topic');
      var name = el('div', 't-name');
      name.appendChild(el('span', '', t.name));
      if (t.weakest) name.appendChild(el('span', 'tag', 'Focus here'));
      var track = el('div', 'track');
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-label', t.name);
      track.setAttribute('aria-valuemin', 0);
      track.setAttribute('aria-valuemax', 100);
      track.setAttribute('aria-valuenow', t.accuracy);
      var fill = el('i', 'fill');
      track.appendChild(fill);
      row.appendChild(name);
      row.appendChild(track);
      row.appendChild(el('span', 'pct', t.accuracy + '%'));
      box.appendChild(row);
      setTimeout(function () { fill.style.width = t.accuracy + '%'; }, 80);
    });

    var best = topics.reduce(function (a, b) { return b.accuracy > a.accuracy ? b : a; });
    var weak = topics.filter(function (t) { return t.weakest; })[0];
    $('#insight').textContent = weak && weak !== best
      ? 'Your strongest topic is ' + best.name + '. Practice ' + weak.name + ' next to raise your average.'
      : 'Nice work. Keep practicing to push every topic higher.';
  }

  function drawTrend(data) {
    var box = $('#trend');
    if (!data || data.length < 2) { box.textContent = 'Play a few more challenges to see your trend.'; return; }
    var W = 400, H = 190, pl = 34, pr = 12, pt = 12, pb = 26, n = data.length;
    var x = function (i) { return pl + i * (W - pl - pr) / (n - 1); };
    var y = function (v) { return pt + (100 - v) / 100 * (H - pt - pb); };
    var pts = data.map(function (v, i) { return x(i).toFixed(1) + ',' + y(Number(v)).toFixed(1); });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line chart of your last ' + n + ' attempt accuracies, from ' + data[0] + ' percent to ' + data[n - 1] + ' percent">';
    [0, 25, 50, 75, 100].forEach(function (v) {
      s += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
      s += '<text x="' + (pl - 6) + '" y="' + (y(v) + 3) + '" text-anchor="end">' + v + '</text>';
    });
    s += '<polygon class="area" points="' + x(0) + ',' + y(0) + ' ' + pts.join(' ') + ' ' + x(n - 1) + ',' + y(0) + '"/>';
    s += '<polyline class="line" points="' + pts.join(' ') + '"/>';
    data.forEach(function (v, i) {
      s += '<circle class="dot" cx="' + x(i).toFixed(1) + '" cy="' + y(Number(v)).toFixed(1) + '" r="4"><title>Attempt ' + (i + 1) + ': ' + v + '%</title></circle>';
      s += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + (i + 1) + '</text>';
    });
    box.innerHTML = s + '</svg>';
  }

  function renderHistory(rows) {
    var body = $('#historyBody');
    body.textContent = '';
    if (!rows.length) {
      var tr = el('tr'), td = el('td', '', 'No attempts yet. Start your first challenge!');
      td.colSpan = 7; td.className = 'empty'; tr.appendChild(td); body.appendChild(tr); return;
    }
    rows.forEach(function (r) {
      var tr = el('tr');
      function cell(label, node) { node.setAttribute('data-label', label); tr.appendChild(node); }
      cell('Level', el('td', '', String(r.level)));
      cell('Challenge', el('td', 'main', r.title));
      cell('Topic', el('td', '', r.topic));
      var res = el('td'); res.appendChild(el('span', 'pill ' + (r.result === 'Solved' ? 'ok' : 'no'), r.result)); cell('Result', res);
      cell('XP', el('td', 'r', (r.xp > 0 ? '+' : '') + r.xp));
      cell('Accuracy', el('td', 'r', r.accuracy + '%'));
      cell('Date', el('td', '', new Date(r.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })));
      body.appendChild(tr);
    });
  }

  function renderBoard(list) {
    var ol = $('#board');
    ol.textContent = '';
    list.forEach(function (p) {
      var li = el('li', p.you ? 'you' : '');
      li.appendChild(el('span', 'pos', '#' + p.rank));
      li.appendChild(el('span', 'nm', p.username + (p.you ? ' (you)' : '')));
      li.appendChild(el('span', 'xp', p.xp.toLocaleString() + ' XP'));
      ol.appendChild(li);
    });
  }

  var ICON_OK = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="var(--green)"/><path d="M10 18.5l5.5 5.5L26 12.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_LOCK = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16.5" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="4 3"/><rect x="11.5" y="17" width="13" height="9" rx="2" fill="var(--muted)"/><path d="M14 17v-3a4 4 0 0 1 8 0v3" fill="none" stroke="var(--muted)" stroke-width="2.2"/></svg>';

  function renderBadges(list) {
    var box = $('#badges');
    box.textContent = '';
    var got = 0;
    list.forEach(function (a) {
      if (a.unlocked) got++;
      var b = el('div', 'badge' + (a.unlocked ? '' : ' locked'));
      b.innerHTML = a.unlocked ? ICON_OK : ICON_LOCK;
      b.appendChild(el('strong', '', a.title));
      b.appendChild(el('span', '', a.description + (a.unlocked ? '' : ' (locked)')));
      box.appendChild(b);
    });
    $('#achCount').textContent = got + ' of ' + list.length + ' unlocked';
  }

  /* ---------- Load ---------- */
  function load() {
    fetch('/api/dashboard', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { window.location.href = 'index.html'; return null; }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) { if (data) render(data); })
      .catch(function (err) {
        console.error('Dashboard failed to load:', err);
        $('#content').classList.add('hidden');
        $('#error').classList.remove('hidden');
      });
  }
  $('#retry').addEventListener('click', load);
  load();
})();