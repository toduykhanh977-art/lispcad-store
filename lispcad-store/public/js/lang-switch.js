(function () {
  if (window.__thcLangSwitchLoaded) return;
  window.__thcLangSwitchLoaded = true;

  const PREF_KEY = 'thc_lang_pref';
  const LANGUAGES = [
    { code: 'vi', label: '🇻🇳 Tiếng Việt (VNĐ)' },
    { code: 'en', label: '🇺🇸 English (USD $)' },
    { code: 'hi', label: '🇮🇳 हिन्दी - Hindi (USD $)' },
    { code: 'ml', label: '🇮🇳 മലയാളം - Malayalam (USD $)' },
    { code: 'ja', label: '🇯🇵 日本語 - Japanese (USD $)' },
    { code: 'ko', label: '🇰🇷 한국어 - Korean (USD $)' },
    { code: 'zh-CN', label: '🇨🇳 中文 - Chinese (USD $)' },
    { code: 'th', label: '🇹🇭 ไทย - Thai (USD $)' },
    { code: 'id', label: '🇮🇩 Bahasa Indonesia (USD $)' },
    { code: 'fr', label: '🇫🇷 Français - French (USD $)' },
    { code: 'es', label: '🇪🇸 Español - Spanish (USD $)' },
    { code: 'de', label: '🇩🇪 Deutsch - German (USD $)' },
    { code: 'ru', label: '🇷🇺 Русский - Russian (USD $)' },
    { code: 'pt', label: '🇧🇷 Português (USD $)' },
    { code: 'ar', label: '🇸🇦 العربية - Arabic (USD $)' }
  ];
  const INCLUDED_CODES = LANGUAGES.map(l => l.code).join(',');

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
    .thc-lang-select {
      background: #f8fafc;
      color: #0f172a;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      outline: none;
      max-width: 230px;
    }
    .thc-lang-select:focus {
      border-color: #0284c7;
      box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2);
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
    if (saved && LANGUAGES.some(l => l.code === saved)) return saved;
    const cookieMatch = document.cookie.match(/(?:^|;\s*)googtrans=\/vi\/([^;]+)/);
    if (cookieMatch && LANGUAGES.some(l => l.code === cookieMatch[1])) return cookieMatch[1];
    return 'vi';
  }

  window.thcGetActiveLang = getActiveLang;
  window.thcIsUsdMode = function () {
    return getActiveLang() !== 'vi';
  };

  window.thcGetUsdNumber = function (vnd, explicitUsd) {
    const vndNum = Math.max(0, Number(vnd) || 0);
    if (vndNum === 0) return 0;
    const usdNum = Number(explicitUsd) || 0;
    if (usdNum > 0) return usdNum;
    return Math.max(1, Math.round(vndNum / 25000));
  };

  window.thcFormatPrice = function (vnd, explicitUsd) {
    const vndNum = Math.max(0, Number(vnd) || 0);
    if (window.thcIsUsdMode()) {
      if (vndNum === 0 && !(Number(explicitUsd) > 0)) return '$0';
      const u = window.thcGetUsdNumber(vndNum, explicitUsd);
      return '$' + (Number.isInteger(u) ? u : u.toFixed(2));
    }
    return vndNum.toLocaleString() + 'đ';
  };

  window.thcFormatOldPrice = function (oldVnd, oldUsd) {
    const vndNum = Math.max(0, Number(oldVnd) || 0);
    const usdNum = Math.max(0, Number(oldUsd) || 0);
    if (window.thcIsUsdMode()) {
      if (usdNum > 0) return '$' + (Number.isInteger(usdNum) ? usdNum : usdNum.toFixed(2));
      if (vndNum > 0) {
        const est = Math.max(2, Math.round(vndNum / 25000));
        return '$' + est;
      }
      return '';
    }
    return vndNum > 0 ? (vndNum.toLocaleString() + 'đ') : '';
  };

  function syncSelects(lang) {
    document.querySelectorAll('.thc-lang-select').forEach((sel) => {
      if (sel.value !== lang) sel.value = lang;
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
    if (!LANGUAGES.some(l => l.code === lang)) lang = 'en';
    localStorage.setItem(PREF_KEY, lang);
    syncSelects(lang);
    window.dispatchEvent(new CustomEvent('thc-lang-changed', { detail: { lang, isUsd: lang !== 'vi' } }));

    if (lang === 'vi') {
      clearGoogTransCookie();
      if (!triggerGoogleTranslate('vi')) {
        window.location.reload();
      } else {
        setTimeout(() => window.location.reload(), 120);
      }
    } else {
      setGoogTransCookie('/vi/' + lang);
      if (!triggerGoogleTranslate(lang)) {
        window.location.reload();
      }
    }
  };

  function buildSelectHtml(activeLang, extraStyle) {
    return `<select class="thc-lang-select notranslate" style="${extraStyle || ''}" aria-label="Select Language / Chọn ngôn ngữ" onchange="thcSetLang(this.value)">
      ${LANGUAGES.map(l => `<option value="${l.code}" ${l.code === activeLang ? 'selected' : ''}>${l.label}</option>`).join('')}
    </select>`;
  }

  function mountLangSwitcher() {
    const activeLang = getActiveLang();
    const slot = document.getElementById('thc-lang-slot');
    if (slot) {
      slot.innerHTML = buildSelectHtml(activeLang, '');
    } else {
      const navRight = document.querySelector('.navbar-right');
      if (navRight && !navRight.querySelector('.thc-lang-select')) {
        const wrap = document.createElement('div');
        wrap.innerHTML = buildSelectHtml(activeLang, '');
        navRight.insertBefore(wrap.firstElementChild, navRight.firstChild);
      }
    }
    const heroSlot = document.getElementById('thc-lang-hero-slot');
    if (heroSlot) {
      heroSlot.innerHTML = buildSelectHtml(activeLang, 'padding: 10px 14px; font-size: 0.9rem; border-radius: 12px; background: #ffffff; border: 1px solid #cbd5e1; height: 100%;');
    }
    const blogMenu = document.querySelector('.blog-menu');
    if (blogMenu && !blogMenu.querySelector('.thc-lang-select')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = buildSelectHtml(activeLang, '');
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
          includedLanguages: INCLUDED_CODES,
          autoDisplay: false
        }, 'google_translate_element_hidden');
        const active = getActiveLang();
        if (active !== 'vi') {
          setTimeout(() => triggerGoogleTranslate(active), 350);
        }
      }
    };
    const s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=thcGoogleTranslateInit';
    s.async = true;
    document.body.appendChild(s);
  }

  function pickLangFromGeoAndBrowser(country, navLang) {
    if (navLang.startsWith('vi') || country === 'VN') return 'vi';
    if (navLang.startsWith('ml')) return 'ml';
    if (navLang.startsWith('hi')) return 'hi';
    if (navLang.startsWith('ja') || country === 'JP') return 'ja';
    if (navLang.startsWith('ko') || country === 'KR') return 'ko';
    if (navLang.startsWith('zh') || country === 'CN' || country === 'TW' || country === 'HK') return 'zh-CN';
    if (navLang.startsWith('th') || country === 'TH') return 'th';
    if (navLang.startsWith('id') || country === 'ID') return 'id';
    if (navLang.startsWith('fr') || country === 'FR') return 'fr';
    if (navLang.startsWith('es') || country === 'ES' || country === 'MX' || country === 'AR') return 'es';
    if (navLang.startsWith('de') || country === 'DE') return 'de';
    if (navLang.startsWith('ru') || country === 'RU') return 'ru';
    if (navLang.startsWith('pt') || country === 'BR' || country === 'PT') return 'pt';
    if (navLang.startsWith('ar') || country === 'SA' || country === 'AE' || country === 'EG') return 'ar';
    return 'en';
  }

  async function autoDetectForeignVisitor() {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved && LANGUAGES.some(l => l.code === saved)) {
      if (saved !== 'vi') setGoogTransCookie('/vi/' + saved);
      return;
    }

    const navLang = (navigator.language || (navigator.languages && navigator.languages[0]) || '').toLowerCase();
    let country = '';
    try {
      const res = await fetch('/api/public/geo');
      if (res.ok) {
        const data = await res.json();
        country = String((data && data.country) || '').toUpperCase();
      }
    } catch (_) {}

    const detected = pickLangFromGeoAndBrowser(country, navLang);
    if (detected !== 'vi') {
      localStorage.setItem(PREF_KEY, detected);
      setGoogTransCookie('/vi/' + detected);
      syncSelects(detected);
      window.dispatchEvent(new CustomEvent('thc-lang-changed', { detail: { lang: detected, isUsd: true } }));
      if (!triggerGoogleTranslate(detected)) {
        setTimeout(() => triggerGoogleTranslate(detected), 600);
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
