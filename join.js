/* صفحة تسجيل ولي الأمر من لينك حضانة معينة (/<slug>)
   بتشتغل من join.html?n=SLUG وكمان من 404.html (لينك /<slug> نفسه). */
(function () {
  var app = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function msg(text, cls) {
    return '<div class="' + (cls || 'hm-err') + '" role="alert" aria-live="assertive">' + esc(text) + '</div>';
  }
  function head(title, sub) {
    return '<div class="hm-top"><h1>' + esc(title) + '</h1>' +
      (sub ? '<p class="muted">' + esc(sub) + '</p>' : '') + '</div>';
  }

  /* ---------- اللينك ---------- */
  function slugFromUrl() {
    if (window.HM_JOIN_SLUG) return String(window.HM_JOIN_SLUG).trim().toLowerCase();
    var q = new URLSearchParams(location.search).get('n');
    if (q) return q.trim().toLowerCase();
    var parts = location.pathname.split('/').filter(Boolean);
    /* /hadanat-masr/<slug> — أول جزء اسم الريبو، التاني هو الحضانة */
    var cand = parts.length >= 2 ? parts[1] : (parts.length === 1 ? parts[0] : '');
    return String(cand || '').trim().toLowerCase();
  }

  var slug = slugFromUrl();
  var nur = null;
  var signedIn = !!HM.session();

  function fail(text) {
    app.innerHTML = head('تسجيل ولي أمر') + '<div class="card">' + msg(text) + 
      '<p style="margin-top:14px"><a class="btn btn-primary" href="index.html">الصفحة الرئيسية</a></p></div>';
  }

  function nurseryBlock() {
    return '<div class="hm-nur"><b>' + esc(nur.name) + '</b>' +
      (nur.phone ? '<div class="muted" dir="ltr">' + esc(nur.phone) + '</div>' : '') + '</div>';
  }

  function accountForm() {
    return '<form id="f" novalidate>' +
      '<div class="field"><label for="nm">اسمك</label>' +
      '<input type="text" id="nm" autocomplete="name" placeholder="مثال: محمد أحمد"></div>' +
      '<div class="field"><label for="ph">رقم الموبايل <span class="req">*</span></label>' +
      '<input type="tel" id="ph" dir="ltr" style="text-align:start" placeholder="01xxxxxxxxx" autocomplete="tel">' +
      '<div class="muted" style="font-size:.8rem">نفس الرقم اللي مسجل بيه الطفل عند الحضانة.</div></div>' +
      '<div class="field"><label for="em">الإيميل <span class="req">*</span></label>' +
      '<input type="email" id="em" dir="ltr" style="text-align:start" autocomplete="username"></div>' +
      '<div class="field"><label for="pw">الباسورد <span class="req">*</span></label>' +
      '<input type="password" id="pw" dir="ltr" style="text-align:start" autocomplete="new-password">' +
      '<div class="muted" style="font-size:.8rem">6 حروف أو أرقام على الأقل.</div></div>' +
      '<div class="hm-cap" id="cap"></div>' +
      '<div class="hm-err" id="m" role="alert" aria-live="assertive"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="go">سجّل وابعت الطلب</button>' +
      '</form>';
  }

  function phoneForm() {
    var s = HM.session() || {};
    return '<form id="f" novalidate>' +
      '<div class="muted" style="font-size:.85rem;margin-bottom:10px">مسجل دخول بحساب <b dir="ltr">' + esc(s.email || '') + '</b></div>' +
      '<div class="field"><label for="ph">رقم الموبايل <span class="req">*</span></label>' +
      '<input type="tel" id="ph" dir="ltr" style="text-align:start" placeholder="01xxxxxxxxx" autocomplete="tel">' +
      '<div class="muted" style="font-size:.8rem">نفس الرقم اللي مسجل بيه الطفل عند الحضانة.</div></div>' +
      '<div class="hm-err" id="m" role="alert" aria-live="assertive"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="go">ابعت طلب انضمام</button>' +
      '</form>';
  }

  function newChildForm(phone, name) {
    return '<div class="hm-note"><h2>الرقم مش مسجل في بيانات أطفال الحضانة</h2>' +
      '<p class="muted" style="margin-top:0">تقدر تبعت للحضانة طلب تسجيل طفل جديد، وهي اللي توافق عليه.</p></div>' +
      '<form id="f2" class="card" novalidate style="margin-top:14px">' +
      '<div class="field"><label for="cn">اسم الطفل <span class="req">*</span></label>' +
      '<input type="text" id="cn"></div>' +
      '<div class="field"><label for="bd">تاريخ الميلاد</label>' +
      '<input type="date" id="bd" dir="ltr" style="text-align:start"></div>' +
      '<div class="field"><label for="nt">ملاحظة للحضانة (اختياري)</label>' +
      '<input type="text" id="nt" placeholder="مثال: عايز أعرف المتاح والمصاريف"></div>' +
      '<div class="hm-err" id="m2" role="alert" aria-live="assertive"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="go2">ابعت طلب التسجيل</button>' +
      '</form>';
  }

  function sent(matches, kind) {
    var list = (matches || []).map(function (m) {
      return '<li><b>' + esc(m.child_name) + '</b>' + (m.status === 'pending' ? ' — مستني موافقة الحضانة' : ' — موجود بالفعل') + '</li>';
    }).join('');
    app.innerHTML = head('تسجيل ولي أمر', nur.name) +
      '<div class="hm-ok"><h2>تم إرسال الطلب ✓</h2>' +
      (list ? '<ul class="hm-req">' + list + '</ul>' : '') +
      '<p class="muted">الطلب وصل للحضانة. مفيش بيانات بتظهرلك غير بعد ما توافق. أول ما توافق هتلاقي طفلك في صفحتك.</p>' +
      '<p><a class="btn btn-primary" href="parent.html">صفحتي</a></p></div>';
    window.scrollTo(0, 0);
  }

  function render() {
    app.innerHTML = head('تسجيل ولي أمر', 'الحضانة اللي باعتالك اللينك') +
      nurseryBlock() +
      '<div class="card" style="margin-top:16px">' +
      (signedIn ? phoneForm() : accountForm()) +
      '</div>' +
      '<p class="muted" style="font-size:.85rem;margin-bottom:30px">' +
      'لو عندك حساب على المنصة بالفعل، <a href="index.html">ادخل من هنا</a> وبعدها افتح اللينك تاني.</p>';

    var f = document.getElementById('f');
    if (!signedIn) HM.captchaMount('cap').catch(function () {});

    f.addEventListener('submit', async function (e) {
      e.preventDefault();
      var m = document.getElementById('m');
      m.textContent = '';
      var phone = document.getElementById('ph').value.trim();
      if (!/^01[0125][0-9]{8}$/.test(phone)) { m.textContent = 'رقم الموبايل مش صحيح.'; return; }
      var go = document.getElementById('go');
      go.disabled = true;
      try {
        if (!signedIn) {
          var nm = document.getElementById('nm').value.trim();
          var em = document.getElementById('em').value.trim();
          var pw = document.getElementById('pw').value;
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('الإيميل مش صحيح.');
          if (pw.length < 6) throw new Error('الباسورد لازم 6 حروف على الأقل.');
          try {
            await HM.signUp(em, pw, 'cap');
          } catch (err) {
            if (err.status === 400 || err.status === 422) {
              throw new Error('الإيميل ده معمول بيه حساب قبل كده. سجّل دخول من الصفحة الرئيسية وبعدها افتح اللينك.');
            }
            throw err;
          }
          if (!HM.session()) throw new Error('الحساب اتعمل بس محتاج تأكيد الإيميل.');
          signedIn = true;
          window.HM_PARENT_NAME = nm;
        }
        /* اختيار الحضانة تلقائيًا من اللينك */
        var ch = await HM.rpc('parent_choose_nursery', { p_slug: slug, p_phone: phone });
        if (ch && ch.pending) {
          var res = await HM.rpc('parent_request_join', {
            p: { phone: phone, parent_name: window.HM_PARENT_NAME || '', kind: 'link', nursery_slug: slug }
          });
          sent((res && res.matches) || []);
          return;
        }

        /* مفيش طفل بالرقم ده: نعرض طلب تسجيل طفل جديد */
        app.innerHTML = head('تسجيل ولي أمر', nur.name) + nurseryBlock() + newChildForm(phone);
        document.getElementById('f2').addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var m2 = document.getElementById('m2');
          m2.textContent = '';
          var cn = document.getElementById('cn').value.trim();
          if (!cn) { m2.textContent = 'اكتب اسم الطفل.'; return; }
          document.getElementById('go2').disabled = true;
          try {
            var r2 = await HM.rpc('parent_request_join', {
              p: { phone: phone, parent_name: window.HM_PARENT_NAME || '', kind: 'new_child',
                   nursery_slug: slug, child_name: cn,
                   birth_date: document.getElementById('bd').value || '',
                   note: document.getElementById('nt').value.trim() }
            });
            sent((r2 && r2.matches) || [], 'new_child');
          } catch (err2) {
            m2.textContent = err2.message || 'حصلت مشكلة.';
            document.getElementById('go2').disabled = false;
          }
        });
        window.scrollTo(0, 0);
      } catch (err) {
        m.textContent = err.message || 'حصلت مشكلة، جرّب تاني.';
        if (!signedIn) HM.captchaReset('cap');
        go.disabled = false;
      }
    });
  }

  async function init() {
    if (!slug || !/^[a-z0-9][a-z0-9-]{2,30}$/.test(slug)) {
      fail('اللينك مش مظبوط. خد اللينك الصح من الحضانة.');
      return;
    }
    try {
      var rows = await HM.req('/rest/v1/nursery_settings?select=name,slug,phone,address&slug=eq.' +
        encodeURIComponent(slug) + '&limit=1');
      nur = rows && rows[0];
    } catch (e) {
      fail('مش قادر أجيب بيانات الحضانة. اتأكد من النت وجرّب تاني.');
      return;
    }
    if (!nur) { fail('مفيش حضانة بالرابط ده. اتأكد من اللينك مع الحضانة.'); return; }
    render();
  }

  init();
})();
