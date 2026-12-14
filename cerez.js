/* Çerez izni (KVKK), Google "gelişmiş izin modu". Google etiketi her ziyarette yüklenir; izin yoksa çerez yazmaz,
   reklam tıklama kimliği gönderilmez (ads_data_redaction) ve Google'a yalnızca çerezsiz sayım sinyali gider.
   İzin verilince Google çerezleri normal çalışır.
   Analitik = Google Analytics (G-GK8KT1NMHH), Reklam = Google Ads (AW-18247498879).
   Seçim bu cihazda localStorage'da "ki-cerez" anahtarıyla tutulur (çerez değil). Sayfanın altındaki
   "Çerez tercihleri" düğmesi bandı yeniden açar; izin geri alınınca Google çerezleri silinir. */
(function () {
  var V = 1, KEY = 'ki-cerez', GA = 'G-GK8KT1NMHH', AW = 'AW-18247498879';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var T = en ? {
    title: 'Cookie preferences',
    text: 'Our site works without cookies. If you allow it, we use cookies to measure visits (Google Analytics) and ad results (Google Ads). If you don’t, no cookies are set; Google only receives an anonymous, cookieless count.',
    change: 'You can change your choice at any time from “Cookie preferences” at the bottom of the page.',
    all: 'Accept all', none: 'Necessary only', manage: 'Manage preferences', save: 'Save my choices',
    policy: 'Privacy & cookies', policyUrl: '/en/privacy/',
    nec: 'Necessary', necD: 'Remembers your choice on this device. Cannot be turned off.',
    an: 'Analytics', anD: 'Shows which pages people find useful (Google Analytics).',
    mk: 'Advertising', mkD: 'Shows how many booking requests our ads bring (Google Ads).'
  } : {
    title: 'Çerez tercihleri',
    text: 'Sitemiz çerezsiz çalışır. İzin verirseniz ziyaretleri (Google Analytics) ve reklam sonuçlarını (Google Ads) ölçmek için çerez kullanırız. İzin vermezseniz çerez yazılmaz; Google’a yalnızca çerezsiz ve kimliksiz bir sayım sinyali gider.',
    change: 'Seçiminizi sayfanın altındaki “Çerez tercihleri” bağlantısından istediğiniz zaman değiştirebilirsiniz.',
    all: 'Tümünü kabul et', none: 'Yalnızca zorunlu', manage: 'Tercihleri yönet', save: 'Seçimlerimi kaydet',
    policy: 'Gizlilik ve çerezler', policyUrl: '/gizlilik-politikasi/',
    nec: 'Zorunlu', necD: 'Seçiminizi bu cihazda hatırlar. Kapatılamaz.',
    an: 'Analitik', anD: 'Hangi sayfaların ilgi gördüğünü ölçer (Google Analytics).',
    mk: 'Reklam', mkD: 'Reklamlarımızdan kaç randevu talebi geldiğini ölçer (Google Ads).'
  };

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('set', 'ads_data_redaction', true);

  var consent = null;
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && saved.v === V) consent = saved; } catch (e) {}

  var loaded = false;
  function loadTag(id) {
    if (loaded) return; loaded = true;
    gtag('js', new Date());
    var s = document.createElement('script'); s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(s);
  }
  function dropCookies(re) {
    var h = location.hostname, parts = h.split('.'), root = parts.slice(-2).join('.');
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim(); if (!re.test(n)) return;
      [null, h, '.' + h, '.' + root].forEach(function (d) {
        document.cookie = n + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }
  function apply() {
    var g = function (v) { return v ? 'granted' : 'denied'; };
    gtag('consent', 'update', { analytics_storage: g(consent.an), ad_storage: g(consent.mk), ad_user_data: g(consent.mk), ad_personalization: g(consent.mk) });
    if (!consent.an) dropCookies(/^_ga(_|$)/);
    if (!consent.mk) dropCookies(/^_gcl_/);
  }

  var box, prefs, more, saveBtn, opener = null;
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function row(k, disabled) {
    return '<div class="ck-cat"><label for="ck_' + k + '">' + T[k] + '</label><input class="ck-sw" type="checkbox" id="ck_' + k + '"' +
      (disabled ? ' checked disabled' : '') + '><p>' + T[k + 'D'] + '</p></div>';
  }
  function build() {
    box = el('section', { 'class': 'ck', id: 'ck', 'aria-labelledby': 'ckTitle', hidden: '' },
      '<h2 id="ckTitle">' + T.title + '</h2><p>' + T.text + '</p>' +
      '<div class="ck-cats" id="ckPrefs" hidden>' + row('nec', true) + row('an') + row('mk') + '<p class="ck-note">' + T.change + '</p></div>' +
      '<div class="ck-btns"><button type="button" class="ck-btn" id="ckAll">' + T.all + '</button>' +
      '<button type="button" class="ck-btn" id="ckNone">' + T.none + '</button>' +
      '<button type="button" class="ck-btn line" id="ckSave" hidden>' + T.save + '</button></div>' +
      '<div class="ck-links"><button type="button" class="ck-more" id="ckMore" aria-expanded="false" aria-controls="ckPrefs">' + T.manage + '</button>' +
      '<a class="ck-more" href="' + T.policyUrl + '">' + T.policy + '</a></div>');
    document.body.appendChild(box);
    prefs = box.querySelector('#ckPrefs'); more = box.querySelector('#ckMore'); saveBtn = box.querySelector('#ckSave');
    box.querySelector('#ckAll').addEventListener('click', function () { save({ an: true, mk: true }); });
    box.querySelector('#ckNone').addEventListener('click', function () { save({ an: false, mk: false }); });
    saveBtn.addEventListener('click', function () { save({ an: box.querySelector('#ck_an').checked, mk: box.querySelector('#ck_mk').checked }); });
    more.addEventListener('click', function () { showPrefs(true); box.querySelector('#ck_an').focus(); });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && consent) close(); });

    // footer: "Çerez tercihleri" next to the privacy link
    var link = document.querySelector('.footer-bottom a[href="' + T.policyUrl + '"]');
    if (link) {
      var b = el('button', { type: 'button', 'class': 'ck-open' }, T.title);
      b.addEventListener('click', function () { open(true, b); });
      link.insertAdjacentText('afterend', ' · ');
      link.parentNode.insertBefore(b, link.nextSibling.nextSibling);
    }
  }
  function showPrefs(on) { prefs.hidden = !on; more.hidden = on; more.setAttribute('aria-expanded', on); saveBtn.hidden = !on; }
  function open(withPrefs, from) {
    opener = from || null;
    box.querySelector('#ck_an').checked = !!(consent && consent.an);
    box.querySelector('#ck_mk').checked = !!(consent && consent.mk);
    showPrefs(withPrefs); box.hidden = false;
    if (from) box.querySelector(withPrefs ? '#ck_an' : '#ckAll').focus();
  }
  function close() { box.hidden = true; if (opener && opener.isConnected) opener.focus({ preventScroll: true }); }
  function save(c) {
    consent = { v: V, an: !!c.an, mk: !!c.mk, at: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(consent)); } catch (e) {}
    apply(); close();
  }

  if (consent) apply();
  // Gelişmiş izin modu: etiket izinden bağımsız yüklenir; izin durumu yukarıda önceden ayarlandı.
  loadTag(AW); gtag('config', GA); gtag('config', AW);
  function start() { build(); if (!consent) open(false); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
