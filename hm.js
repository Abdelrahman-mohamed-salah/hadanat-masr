/* حضانات مصر — طبقة الاتصال بسوبا بيز (مفتاح عام + جلسة المستخدم) */
window.HM = (function () {
  const C = window.HM_CONFIG;
  const SKEY = 'hm_session';
  const capWidgets = {};
  let capScript = null;

  function session() {
    try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; }
  }
  function setSession(s) {
    try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch (e) {}
  }

  /* ---------- التحقق من إن الزائر مش روبوت (Cloudflare Turnstile) ---------- */
  function captchaOn() { return !!(C.turnstileKey); }

  function loadCaptcha() {
    if (window.turnstile) return Promise.resolve();
    if (capScript) return capScript;
    capScript = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('مش قادر أحمّل التحقق. اتأكد من النت وجرّب تاني.')); };
      document.head.appendChild(s);
    });
    return capScript;
  }

  async function captchaMount(elId) {
    if (!captchaOn()) return;
    const el = document.getElementById(elId);
    if (!el) return;
    await loadCaptcha();
    if (capWidgets[elId] != null) return;
    capWidgets[elId] = window.turnstile.render(el, {
      sitekey: C.turnstileKey,
      language: 'ar',
      theme: 'light'
    });
  }

  function captchaToken(elId) {
    if (!captchaOn()) return '';
    try {
      if (!window.turnstile) return '';
      let t = '';
      if (capWidgets[elId] != null) t = window.turnstile.getResponse(capWidgets[elId]) || '';
      if (!t) t = window.turnstile.getResponse() || '';
      return t;
    } catch (e) { return ''; }
  }

  function captchaReset(elId) {
    try {
      if (window.turnstile && capWidgets[elId] != null) window.turnstile.reset(capWidgets[elId]);
    } catch (e) {}
  }

  function captchaNeeded(elId) {
    if (!captchaOn()) return '';
    const t = captchaToken(elId);
    if (!t) throw new Error('لازم تأكد إنك مش روبوت الأول (مربع التحقق تحت الحقول).');
    return t;
  }

  /* ---------- طلبات ---------- */
  async function req(path, opts) {
    const o = opts || {};
    const headers = Object.assign({ apikey: C.key }, o.headers || {});
    let body = o.body;
    if (o.json !== undefined) { body = JSON.stringify(o.json); headers['Content-Type'] = 'application/json'; }
    headers.Authorization = 'Bearer ' + (o.token || C.key);
    let res;
    try {
      res = await fetch(C.url + path, { method: o.method || 'GET', headers: headers, body: body });
    } catch (e) {
      throw new Error('مش قادر أوصل للسيرفر. اتأكد من النت وجرّب تاني.');
    }
    const raw = await res.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = raw; }
    if (!res.ok) {
      const msg = (data && (data.message || data.msg || data.error_description || data.hint || data.error)) || ('حصلت مشكلة (' + res.status + ')');
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function signUp(email, password, captchaElId) {
    const tok = captchaElId ? captchaNeeded(captchaElId) : '';
    const body = { email: email, password: String(password) };
    if (tok) body.gotrue_meta_security = { captcha_token: tok };
    const d = await req('/auth/v1/signup', { method: 'POST', json: body });
    if (d && d.access_token) {
      setSession({ access_token: d.access_token, refresh_token: d.refresh_token, email: email,
                   expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000 });
      return true;
    }
    return false; /* الحساب اتعمل بس محتاج تأكيد إيميل */
  }

  async function signIn(email, password, captchaElId) {
    const tok = captchaElId ? captchaNeeded(captchaElId) : '';
    const body = { email: email, password: String(password) };
    if (tok) body.gotrue_meta_security = { captcha_token: tok };
    const d = await req('/auth/v1/token?grant_type=password', { method: 'POST', json: body });
    setSession({ access_token: d.access_token, refresh_token: d.refresh_token,
                 email: (d.user && d.user.email) || email,
                 expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000 });
    return session();
  }

  async function token() {
    const s = session();
    if (!s || !s.access_token) throw new Error('لازم تسجل دخول الأول.');
    if (s.expires_at && Date.now() < s.expires_at - 60000) return s.access_token;
    if (!s.refresh_token) { setSession(null); throw new Error('الجلسة انتهت. سجل دخول تاني.'); }
    const d = await req('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', json: { refresh_token: s.refresh_token }
    });
    setSession({ access_token: d.access_token, refresh_token: d.refresh_token || s.refresh_token,
                 email: s.email, expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000 });
    return d.access_token;
  }

  async function rpc(name, args) {
    return req('/rest/v1/rpc/' + name, { method: 'POST', json: args || {}, token: await token() });
  }

  async function get(path) {
    return req(path, { token: await token() });
  }

  function signOut() { setSession(null); }

  return { req, get, signUp, signIn, token, rpc, session, signOut,
           captchaOn, captchaMount, captchaToken, captchaReset, captchaNeeded };
})();
