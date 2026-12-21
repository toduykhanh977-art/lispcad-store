(function () {
  if (window.__thcLangSwitchLoaded) return;
  window.__thcLangSwitchLoaded = true;

  const PREF_KEY = 'thc_lang_pref';

  // Hide Google Translate top banner & tooltips cleanly
  const style = document.createElement('style');
  style.textContent = `
    .goog-te-banner-frame.skiptranslate,
    iframe.goog-te-banner-frame,
    .VIpgJd-ZVi9od-ORHb-OEVmcd,
    #goog-gt-tt,
    .goog-te-balloon-frame,
    .goog-tooltip {
      display: none !important;
      visibility: hidden !important;
    }
    body { top: 0px !important; position: static !important; }
    #google_translate_element_hidden { position: fixed; left: -9999px; top: -9999px; width: 1px; height: 1px; overflow: hidden; }
    .thc-lang-pill {
      display: inline-flex;
      align-items: center;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 2px;
      gap: 2px;
      flex-shrink: 0;
    }
    .thc-lang-btn {
      border: none;
      background: transparent;
      color: #334155;
      font-size: 0.76rem;
      font-weight: 800;
      padding: 4px 8px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      line-height: 1.2;
    }
    .thc-lang-btn.active {
      background: #0284c7;
      color: #ffffff;
      box-shadow: 0 1px 4px rgba(2, 132, 199, 0.3);
    }
  `;
  document.head.appendChild(style);

  function setGoogTransCookie(val) {
    const host = window.location.hostname;
    document.cookie = 'googtrans=' + val + '; path=/';
    if (host && host.includes('.')) {
      document.cookie = 'googtrans=' + val + '; path=/; domain=.' + host;
      document.cookie = 'googtrans=' + val + '; path=/; domain=' + host;
    }
  }

  function clearGoogTransCookie() {
    const host = window.location.hostname;
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/';
    if (host && host.includes('.')) {
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.' + host;
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=' + host;
    }
  }

  function getActiveLang() {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
    const cookieMatch = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (cookieMatch && cookieMatch[1].includes('/en')) return 'en';
    return 'vi';
  }

  function updatePillActive(lang) {
    document.querySelectorAll('.thc-lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
  }

  function triggerGoogleTranslate(lang) {
    const combo = document.querySelector('select.goog-te-combo');
    if (!combo) return false;
    combo.value = lang;
    combo.dispatchEvent(new Event('change'));
    return true;
  }

  window.thcSetLang = function (lang) {
    localStorage.setItem(PREF_KEY, lang);
    updatePillActive(lang);
    if (lang === 'en') {
      setGoogTransCookie('/vi/en');
      if (!triggerGoogleTranslate('en')) {
        window.location.reload();
      }
    } else {
      clearGoogTransCookie();
      if (!triggerGoogleTranslate('vi')) {
        window.location.reload();
      } else {
        setTimeout(() => window.location.reload(), 120);
      }
    }
  };

  function mountLangSwitcher() {
    const activeLang = getActiveLang();
    const html = `
      <div class="thc-lang-pill notranslate" title="Chọn ngôn ngữ / Select Language">
        <button type="button" class="thc-lang-btn ${activeLang === 'vi' ? 'active' : ''}" data-lang="vi" onclick="thcSetLang('vi')">🇻🇳 VI</button>
        <button type="button" class="thc-lang-btn ${activeLang === 'en' ? 'active' : ''}" data-lang="en" onclick="thcSetLang('en')">🇺🇸 EN</button>
      </div>
    `;
    const slot = document.getElementById('thc-lang-slot');
    if (slot) {
      slot.innerHTML = html;
      return;
    }
    const navRight = document.querySelector('.navbar-right');
    if (navRight && !navRight.querySelector('.thc-lang-pill')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      navRight.insertBefore(wrap.firstElementChild, navRight.firstChild);
      return;
    }
    const blogMenu = document.querySelector('.blog-menu');
    if (blogMenu && !blogMenu.querySelector('.thc-lang-pill')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      blogMenu.appendChild(wrap.firstElementChild);
    }
  }

  function loadGoogleTranslateWidget() {
    if (!document.getElementById('google_translate_element_hidden')) {
      const div = document.createElement('div');
      div.id = 'google_translate_element_hidden';
      document.body.appendChild(div);
    }
    window.thcGoogleTranslateInit = function () {
      if (window.google && window.google.translate) {
        new window.google.translate.TranslateElement({
          pageLanguage: 'vi',
          includedLanguages: 'en,vi',
          autoDisplay: false
        }, 'google_translate_element_hidden');
        if (getActiveLang() === 'en') {
          setTimeout(() => triggerGoogleTranslate('en'), 350);
        }
      }
    };
    const s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=thcGoogleTranslateInit';
    s.async = true;
    document.body.appendChild(s);
  }

  async function autoDetectForeignVisitor() {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved === 'en' || saved === 'vi') {
      if (saved === 'en') setGoogTransCookie('/vi/en');
      return;
    }
    const navLang = (navigator.language || (navigator.languages && navigator.languages[0]) || '').toLowerCase();
    let shouldEn = Boolean(navLang && !navLang.startsWith('vi'));

    if (!shouldEn) {
      try {
        const res = await fetch('/api/public/geo');
        if (res.ok) {
          const data = await res.json();
          if (data && data.isForeign) shouldEn = true;
        }
      } catch (_) {}
    }

    if (shouldEn) {
      localStorage.setItem(PREF_KEY, 'en');
      setGoogTransCookie('/vi/en');
      updatePillActive('en');
      if (!triggerGoogleTranslate('en')) {
        setTimeout(() => triggerGoogleTranslate('en'), 600);
      }
    }
  }

  function init() {
    mountLangSwitcher();
    autoDetectForeignVisitor().then(() => {
      loadGoogleTranslateWidget();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
