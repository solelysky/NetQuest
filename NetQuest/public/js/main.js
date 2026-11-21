(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ================= Settings ================= */
  var API_BASE = '/api/auth';
  // While there is no backend, the recovery flow runs in demo mode and shows the
  // code on screen. Set this to false once your server is ready so no code is ever shown.
  var ALLOW_DEMO_FALLBACK = true;

  /* ================= Elements ================= */
  var tabs = { login: $('#tab-login'), register: $('#tab-register') };
  var panels = { login: $('#login'), register: $('#register'), forgot: $('#forgot') };
  var tabBar = $('.tabs'), done = $('#done');

  /* ================= Navigation ================= */
  function show(name) {
    Object.keys(panels).forEach(function (k) {
      panels[k].classList.toggle('hidden', k !== name);
    });
    Object.keys(tabs).forEach(function (k) {
      tabs[k].setAttribute('aria-selected', k === name);
    });
    tabBar.classList.toggle('hidden', name === 'forgot');
    done.style.display = 'none';
    if (name === 'forgot') resetForgot();
    try { history.replaceState(null, '', '#' + name); } catch (e) {}
  }
  Object.keys(tabs).forEach(function (k) {
    tabs[k].addEventListener('click', function () { show(k); });
  });
  $$('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.dataset.go); });
  });
  window.addEventListener('hashchange', function () {
    var h = location.hash.slice(1);
    if (panels[h]) show(h);
  });

  /* ================= Helpers ================= */
  var emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var userRx = /^[A-Za-z0-9_]{3,16}$/;
  function strong(v) { return v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v); }

  function flag(el, bad, text) {
    var f = el.closest('.field');
    f.classList.toggle('bad', bad);
    el.setAttribute('aria-invalid', bad);
    if (bad && text) { var m = $('.msg', f); if (m) m.textContent = text; }
    return !bad;
  }
  function busy(btn, on, text) {
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = text; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }

  // Show / hide password
  $$('.eye').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = document.getElementById(b.dataset.for), hidden = i.type === 'password';
      i.type = hidden ? 'text' : 'password';
      b.textContent = hidden ? 'Hide' : 'Show';
      b.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
    });
  });

  // Password strength meter
  function bindMeter(input, meter, label) {
    var bars = $$('i', meter), base = label.textContent;
    input.addEventListener('input', function () {
      var v = input.value, s = 0;
      if (v.length >= 8) s++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
      if (/\d/.test(v)) s++;
      if (/[^A-Za-z0-9]/.test(v)) s++;
      var cols = ['#c4281c', '#e08a00', '#7bbf3f', '#0a9b4a'];
      bars.forEach(function (b, i) { b.style.background = i < s ? cols[s - 1] : ''; });
      label.textContent = v ? ['Too weak', 'Weak', 'Good', 'Strong'][Math.max(s - 1, 0)] : base;
    });
  }
  bindMeter($('#r-pass'), $('#r-meter'), $('#r-strength'));
  bindMeter($('#n-pass'), $('#n-meter'), $('#n-strength'));

  // Clear an error as soon as the person edits the field
  $$('input, select').forEach(function (el) {
    var ev = (el.type === 'checkbox' || el.tagName === 'SELECT') ? 'change' : 'input';
    el.addEventListener(ev, function () { el.closest('.field').classList.remove('bad'); });
  });

  function finish(title, text) {
    Object.keys(panels).forEach(function (k) { panels[k].classList.add('hidden'); });
    tabBar.classList.add('hidden');
    $('#doneTitle').textContent = title;
    $('#doneText').textContent = text;
    done.style.display = 'block';
  }
  $('#back').addEventListener('click', function () { show('login'); });

  /* ================= API layer (with demo fallback) ================= */
  var demoStore = { email: '', code: '', expires: 0, attempts: 0 };
  var demo = {
    send: function (b) {
      demoStore = { email: b.email, code: String(Math.floor(100000 + Math.random() * 900000)), expires: Date.now() + 10 * 60 * 1000, attempts: 0 };
      return { demo: true, code: demoStore.code };
    },
    verify: function (b) {
      if (Date.now() > demoStore.expires) throw new Error('This code has expired. Request a new one.');
      if (demoStore.attempts >= 5) throw new Error('Too many attempts. Request a new code.');
      demoStore.attempts++;
      if (b.code !== demoStore.code) throw new Error('That code is incorrect. ' + (5 - demoStore.attempts) + ' attempts left.');
      return { resetToken: 'demo-token' };
    },
    reset: function () { return { ok: true }; }
  };

  function request(path, body, demoFn) {
    function useDemo() { return Promise.resolve().then(function () { return demoFn(body); }); }
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        // 404 / 405 / 501 means there is no API on this server
        if ([404, 405, 501].indexOf(r.status) !== -1 && ALLOW_DEMO_FALLBACK) return useDemo();
        if (!r.ok) throw new Error(d.message || 'Something went wrong. Try again.');
        return d;
      });
    }, function () {
      if (ALLOW_DEMO_FALLBACK) return useDemo();
      throw new Error('Can’t reach the server. Check your connection and try again.');
    });
  }

  /* Plain POST for sign in / register (no demo fallback: these need the real server) */
  function post(path, body) {
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.message || 'Something went wrong. Try again.'); e.field = d.field; throw e; }
        return d;
      });
    }, function () {
      throw new Error('Can’t reach the server. Check your connection and try again.');
    });
  }
  function showFormError(sel, text) {
    var box = $(sel);
    box.textContent = text;
    box.classList.remove('hidden');
  }
  // hide the big error box as soon as the person edits the form again
  $$('form').forEach(function (f) {
    f.addEventListener('input', function () {
      var fe = $('.form-error', f);
      if (fe) fe.classList.add('hidden');
    });
  });

  /* ================= Sign in ================= */
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('#l-id'), pw = $('#l-pass'), btn = $('button[type=submit]', e.target);
    var ok = flag(id, !id.value.trim());
    ok = flag(pw, !pw.value, 'Enter your password.') && ok;
    if (!ok) return;
    $('#loginError').classList.add('hidden');
    busy(btn, true, 'Signing in…');
    post('/login', { identifier: id.value.trim(), password: pw.value, remember: $('#remember').checked })
      .then(function () { window.location.href = 'dashboard.html'; })
      .catch(function (err) { showFormError('#loginError', err.message); busy(btn, false); });
  });

  /* ================= Register ================= */
  var dob = $('#r-dob'), today = new Date();
  dob.max = today.toISOString().slice(0, 10);
  function dobError(v) {
    if (!v) return 'Enter your date of birth.';
    var d = new Date(v + 'T00:00:00');
    if (isNaN(d) || d > today) return 'Enter a date in the past.';
    var age = today.getFullYear() - d.getFullYear(), m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    if (age < 13) return 'You must be at least 13 years old.';
    if (age > 120) return 'Enter a valid date of birth.';
    return '';
  }

  $('#regForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#r-name'), user = $('#r-user'), email = $('#r-email'),
        gender = $('#r-gender'), pass = $('#r-pass'), conf = $('#r-conf');
    var ok = true;
    ok = flag(name, name.value.trim().length < 2) && ok;
    ok = flag(user, !userRx.test(user.value.trim()), 'Use 3–16 letters, numbers or underscores.') && ok;
    ok = flag(email, !emailRx.test(email.value.trim())) && ok;
    var de = dobError(dob.value);
    ok = flag(dob, !!de, de) && ok;
    ok = flag(gender, !gender.value) && ok;
    ok = flag(pass, !strong(pass.value)) && ok;
    ok = flag(conf, !conf.value || conf.value !== pass.value) && ok;
    if (!ok) return;
    var btn = $('button[type=submit]', e.target);
    $('#regError').classList.add('hidden');
    busy(btn, true, 'Creating account…');
    post('/register', {
      fullName: name.value.trim(), username: user.value.trim(), email: email.value.trim(),
      dateOfBirth: dob.value, gender: gender.value, password: pass.value
    }).then(function () {
      $('#l-id').value = user.value.trim();
      finish('Account created', 'Welcome, ' + user.value.trim() + '. You can now sign in.');
    }).catch(function (err) {
      var fields = { fullName: name, username: user, email: email, dateOfBirth: dob, gender: gender, password: pass };
      if (err.field && fields[err.field]) flag(fields[err.field], true, err.message);
      else showFormError('#regError', err.message);
    }).then(function () { busy(btn, false); });
  });

  /* ================= Forgot password ================= */
  var state = { email: '', token: '', timer: null };
  var boxes = $$('#codeBoxes input');
  var resendBtn = $('#resend');

  function goStep(n) {
    $$('.step').forEach(function (s) { s.classList.toggle('hidden', +s.dataset.step !== n); });
    $$('.steps i').forEach(function (b, i) { b.classList.toggle('on', i < n); });
    var first = $('.step[data-step="' + n + '"] input');
    if (first) setTimeout(function () { first.focus(); }, 0);
  }
  function resetForgot() {
    clearInterval(state.timer);
    state.token = '';
    ['#f-email', '#n-pass', '#n-conf'].forEach(function (s) { $(s).value = ''; });
    clearBoxes();
    $('#demoNotice').classList.add('hidden');
    $$('#forgot .field').forEach(function (f) { f.classList.remove('bad'); });
    goStep(1);
  }

  // Step 1: send the code
  $('#forgotForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('#f-email'), email = input.value.trim().toLowerCase();
    if (!flag(input, !emailRx.test(email))) return;
    sendCode(email, $('button[type=submit]', e.target), false);
  });

  function sendCode(email, btn, isResend) {
    busy(btn, true, 'Sending…');
    request('/forgot-password', { email: email }, demo.send).then(function (res) {
      state.email = email;
      $('#sentTo').textContent = email;
      var notice = $('#demoNotice');
      if (res && res.demo) { $('#demoCode').textContent = res.code; notice.classList.remove('hidden'); }
      else notice.classList.add('hidden');
      clearBoxes();
      startResend();
      if (!isResend) goStep(2); else boxes[0].focus();
    }).catch(function (err) {
      if (isResend) { codeError(err.message); } else { flag($('#f-email'), true, err.message); }
    }).then(function () { busy(btn, false); });
  }

  function startResend() {
    var left = 30;
    clearInterval(state.timer);
    resendBtn.disabled = true;
    resendBtn.textContent = 'Resend code in ' + left + 's';
    state.timer = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(state.timer); resendBtn.disabled = false; resendBtn.textContent = 'Resend code'; }
      else resendBtn.textContent = 'Resend code in ' + left + 's';
    }, 1000);
  }
  resendBtn.addEventListener('click', function () { sendCode(state.email, resendBtn, true); });
  $('#changeEmail').addEventListener('click', function () { resetForgot(); });

  // Step 2: six-digit code boxes
  function getCode() { return boxes.map(function (b) { return b.value; }).join(''); }
  function clearBoxes() { boxes.forEach(function (b) { b.value = ''; }); }
  function codeError(text) {
    $('#codeMsg').textContent = text;
    $('#codeField').classList.add('bad');
  }
  boxes.forEach(function (box, i) {
    box.addEventListener('input', function () {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      if (box.value && i < boxes.length - 1) boxes[i + 1].focus();
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
      if (e.key === 'ArrowLeft' && i > 0) boxes[i - 1].focus();
      if (e.key === 'ArrowRight' && i < boxes.length - 1) boxes[i + 1].focus();
    });
    box.addEventListener('focus', function () { box.select(); });
    box.addEventListener('paste', function (e) {
      var text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
      if (!text) return;
      e.preventDefault();
      text.split('').forEach(function (ch, k) { boxes[k].value = ch; });
      boxes[Math.min(text.length, 5)].focus();
    });
  });

  $('#codeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = getCode(), btn = $('button[type=submit]', e.target);
    if (code.length < 6) { codeError('Enter the 6-digit code.'); return; }
    $('#codeField').classList.remove('bad');
    busy(btn, true, 'Verifying…');
    request('/verify-code', { email: state.email, code: code }, demo.verify).then(function (res) {
      state.token = res.resetToken;
      clearInterval(state.timer);
      goStep(3);
    }).catch(function (err) {
      codeError(err.message);
      clearBoxes();
      boxes[0].focus();
    }).then(function () { busy(btn, false); });
  });

  // Step 3: set the new password
  $('#resetForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var pass = $('#n-pass'), conf = $('#n-conf'), btn = $('button[type=submit]', e.target);
    var ok = flag(pass, !strong(pass.value));
    ok = flag(conf, !conf.value || conf.value !== pass.value) && ok;
    if (!ok) return;
    busy(btn, true, 'Saving…');
    request('/reset-password', { email: state.email, resetToken: state.token, password: pass.value }, demo.reset)
      .then(function () {
        $('#l-id').value = state.email;
        finish('Password updated', 'You can now sign in with your new password.');
      })
      .catch(function (err) { flag(conf, true, err.message); })
      .then(function () { busy(btn, false); });
  });

  /* ================= Start ================= */
  if (panels[location.hash.slice(1)]) show(location.hash.slice(1));
})();
