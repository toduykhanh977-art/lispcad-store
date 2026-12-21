(function () {
  const TOTAL_SECONDS = 30;

  function renderUnlockWidget(options) {
    const opts = options || {};
    const host = document.getElementById('thc-pass-unlock-box');
    if (!host) return;

    let slug = opts.slug || '';
    if (!slug) {
      const m = (window.location.pathname || '').match(/\/blog\/([^/]+)\.html$/i);
      if (m) slug = m[1];
    }
    const hasDownloadLink = Boolean(opts.hasDownloadLink);
    let enableCountdown = Boolean(opts.enableCountdown);
    const is116Post = slug === 'tong-hop-116-lisp-autocad-mien-phi-by-to-duy-khanh';

    if (is116Post) {
      host.innerHTML = `<div id="thc-related-lisp-section" style="margin-top: 28px;"></div>`;
      if (!document.getElementById('thc-floating-116-btn')) {
        if (!document.getElementById('thc-floating-116-style')) {
          const st = document.createElement('style');
          st.id = 'thc-floating-116-style';
          st.textContent = `
            #thc-floating-116-btn {
              position: fixed; right: 16px; top: 50%; transform: translateY(-50%);
              z-index: 999; display: inline-flex; align-items: center; gap: 9px;
              background: linear-gradient(135deg,#16a34a 0%,#0284c7 100%);
              color: #ffffff; text-decoration: none; padding: 12px 16px; border-radius: 14px;
              box-shadow: 0 8px 24px rgba(2,132,199,0.4); border: 2px solid rgba(255,255,255,0.85);
              transition: transform 0.15s ease;
            }
            #thc-floating-116-btn:hover { transform: translateY(-50%) scale(1.04); }
            @media (max-width: 768px) {
              #thc-floating-116-btn {
                top: auto; bottom: 14px; right: 12px; transform: none;
                padding: 10px 14px; border-radius: 999px;
              }
              #thc-floating-116-btn:hover { transform: scale(1.03); }
            }
          `;
          document.head.appendChild(st);
        }
        const floatBtn = document.createElement('a');
        floatBtn.id = 'thc-floating-116-btn';
        floatBtn.href = opts.ctaUrl || '/?search=116%20lisp';
        floatBtn.innerHTML = `
          <span style="font-size: 1.15rem;">📥</span>
          <span style="display:flex;flex-direction:column;line-height:1.2;text-align:left;">
            <span style="font-size:0.84rem;font-weight:900;letter-spacing:0.3px;">BẤM TẢI 116 LISP</span>
            <span style="font-size:0.72rem;font-weight:700;color:#dcfce7;">Ở ĐÂY</span>
          </span>
        `;
        document.body.appendChild(floatBtn);
      }
      setup116SingleFileTimers(enableCountdown);
      loadRelatedLispCards(opts.ctaUrl || '');
      return;
    }

    const titleText = hasDownloadLink
      ? '📥 Tải Tài Liệu / File CAD Miễn Phí'
      : '🔐 Nhận Mã Mở Khóa Tài Liệu / File PDF Miễn Phí';
    const descText = enableCountdown
      ? (hasDownloadLink
        ? 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để mở khóa link tải file.'
        : 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để nhận mật khẩu giải nén / mở khóa tài liệu.')
      : (hasDownloadLink
        ? 'Bấm nút bên dưới để mở khóa đường dẫn tải tài liệu và file CAD thực hành miễn phí.'
        : 'Bấm nút bên dưới để nhận mật khẩu giải nén / mở khóa tài liệu học tập miễn phí.');
    const btnText = enableCountdown
      ? (hasDownloadLink ? '📥 Bấm Vào Đây Để Tải File Miễn Phí (30s)' : '🔑 Bấm Vào Đây Để Lấy Mã Mở Khóa (30s)')
      : (hasDownloadLink ? '📥 Lấy Link Tải Tài Liệu Miễn Phí' : '🔑 Lấy Mã Mở Khóa Tài Liệu');

    host.innerHTML = `
      <div id="thc-related-lisp-section" style="margin-top: 28px;"></div>
      <div style="margin-top: 24px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; border: 1px solid #334155; border-radius: 14px; padding: 24px 20px; text-align: center; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);">
        <div style="font-size: 1.15rem; font-weight: 800; color: #38bdf8; margin-bottom: 6px;">
          ${titleText}
        </div>
        <p id="thc-pass-desc" style="margin: 0 0 16px 0; font-size: 0.92rem; color: #cbd5e1;">
          ${descText}
        </p>

        <button type="button" id="thc-start-pass-btn" style="background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%); color: #ffffff; border: none; border-radius: 10px; padding: 13px 24px; font-size: 1rem; font-weight: 800; cursor: pointer; box-shadow: 0 4px 14px rgba(34, 197, 94, 0.35);">
          ${btnText}
        </button>

        <div id="thc-countdown-panel" style="display: none; max-width: 420px; margin: 10px auto 0 auto;">
          <div style="font-size: 2.1rem; font-weight: 900; color: #fbbf24; line-height: 1.2;">
            <span id="thc-sec-left">${TOTAL_SECONDS}</span>s
          </div>
          <div style="width: 100%; height: 10px; background: #334155; border-radius: 999px; overflow: hidden; margin: 12px 0;">
            <div id="thc-progress-bar" style="width: 0%; height: 100%; background: linear-gradient(90deg, #38bdf8, #22c55e); transition: width 0.3s ease;"></div>
          </div>
          <div id="thc-timer-status" style="font-size: 0.88rem; color: #93c5fd; font-weight: 600;">
            ⏳ Đang đếm ngược... Vui lòng ở lại trang này.
          </div>
        </div>

        <div id="thc-pass-result" style="display: none; max-width: 460px; margin: 14px auto 0 auto; background: #052e16; border: 1px solid #22c55e; border-radius: 12px; padding: 16px;">
          <div id="thc-pass-mode-box" style="display: none;">
            <div style="font-size: 0.85rem; color: #86efac; font-weight: 700; margin-bottom: 6px;">
              ✅ MÃ MỞ KHÓA TÀI LIỆU CỦA BẠN:
            </div>
            <div id="thc-pass-value" style="font-family: Consolas, monospace; font-size: 1.55rem; font-weight: 900; letter-spacing: 2px; color: #fbbf24; background: #0f172a; padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; user-select: all;">
              ...
            </div>
            <button type="button" id="thc-copy-pass-btn" style="background: #0284c7; color: #ffffff; border: none; border-radius: 8px; padding: 9px 18px; font-size: 0.9rem; font-weight: 700; cursor: pointer;">
              📋 Copy Mã Mở Khóa
            </button>
          </div>
          <div id="thc-download-mode-box" style="display: none;">
            <div style="font-size: 0.9rem; color: #86efac; font-weight: 700; margin-bottom: 12px;">
              ✅ LINK TẢI TÀI LIỆU ĐÃ SẴN SÀNG!
            </div>
            <a id="thc-download-link-btn" href="#" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: linear-gradient(135deg, #16a34a 0%, #22c55e 100%); color: #ffffff; text-decoration: none; border-radius: 10px; padding: 12px 24px; font-size: 1rem; font-weight: 800; box-shadow: 0 4px 14px rgba(34, 197, 94, 0.35);">
              ⬇️ Tải Xuống Ngay
            </a>
          </div>
        </div>
      </div>
    `;

    const startBtn = document.getElementById('thc-start-pass-btn');
    const countdownPanel = document.getElementById('thc-countdown-panel');
    const secEl = document.getElementById('thc-sec-left');
    const progressEl = document.getElementById('thc-progress-bar');
    const statusEl = document.getElementById('thc-timer-status');
    const resultPanel = document.getElementById('thc-pass-result');
    const passModeBox = document.getElementById('thc-pass-mode-box');
    const dlModeBox = document.getElementById('thc-download-mode-box');
    const dlLinkBtn = document.getElementById('thc-download-link-btn');
    const passValEl = document.getElementById('thc-pass-value');
    const copyBtn = document.getElementById('thc-copy-pass-btn');

    let isLoaded = false;
    let remaining = TOTAL_SECONDS;
    let timerId = null;
    let isCounting = false;

    function isUserViewing() {
      return !document.hidden && document.hasFocus();
    }

    function updateStatusView() {
      if (!isCounting || !statusEl) return;
      if (isUserViewing()) {
        statusEl.style.color = '#93c5fd';
        statusEl.textContent = '⏳ Đang đếm ngược... Vui lòng ở lại trang này.';
      } else {
        statusEl.style.color = '#fbbf24';
        statusEl.textContent = '⏸ Đang tạm dừng! Hãy mở lại trang này để đồng hồ tiếp tục đếm.';
      }
    }

    async function revealPassOrDownload() {
      if (isLoaded) return;
      isLoaded = true;
      isCounting = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (countdownPanel) countdownPanel.style.display = 'none';
      startBtn.disabled = true;
      startBtn.textContent = '⏳ Đang tải...';
      try {
        const q = slug ? ('?slug=' + encodeURIComponent(slug)) : '';
        const res = await fetch('/api/public/blog-pass' + q);
        const data = await res.json();
        startBtn.style.display = 'none';
        resultPanel.style.display = 'block';
        if (data && data.mode === 'download' && data.downloadUrl) {
          dlModeBox.style.display = 'block';
          dlLinkBtn.href = data.downloadUrl;
        } else {
          passModeBox.style.display = 'block';
          passValEl.textContent = (data && data.pass) ? data.pass : 'T8cK3wH9nQ5x';
        }
        if (slug) {
          fetch('/api/public/blog-download-hit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug })
          }).then(r => r.json()).then(hit => {
            const cntEl = document.getElementById('post-download-count');
            if (cntEl && hit && hit.downloadCount !== undefined) {
              cntEl.textContent = Number(hit.downloadCount).toLocaleString();
            }
          }).catch(() => {});
        }
      } catch (_) {
        startBtn.style.display = 'none';
        resultPanel.style.display = 'block';
        passModeBox.style.display = 'block';
        passValEl.textContent = 'T8cK3wH9nQ5x';
      }
    }

    if (opts.enableCountdown === undefined && slug) {
      fetch('/api/public/blog-post/' + encodeURIComponent(slug))
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d && d.post && d.post.enableCountdown) {
            enableCountdown = true;
            const descEl = document.getElementById('thc-pass-desc');
            if (descEl) {
              descEl.innerHTML = (d.post.hasDownloadLink)
                ? 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để mở khóa link tải file.'
                : 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để nhận mật khẩu giải nén / mở khóa tài liệu.';
            }
            if (!isCounting && !isLoaded) {
              startBtn.textContent = (d.post.hasDownloadLink)
                ? '📥 Bấm Vào Đây Để Tải File Miễn Phí (30s)'
                : '🔑 Bấm Vào Đây Để Lấy Mã Mở Khóa (30s)';
            }
          }
        }).catch(() => {});
    }

    startBtn.addEventListener('click', function () {
      if (!enableCountdown) {
        revealPassOrDownload();
        return;
      }
      if (isCounting || isLoaded) return;
      startBtn.style.display = 'none';
      countdownPanel.style.display = 'block';
      isCounting = true;
      remaining = TOTAL_SECONDS;
      secEl.textContent = String(remaining);
      progressEl.style.width = '0%';
      updateStatusView();

      timerId = setInterval(function () {
        updateStatusView();
        if (!isUserViewing()) return;
        remaining -= 1;
        if (remaining < 0) remaining = 0;
        secEl.textContent = String(remaining);
        const pct = Math.round(((TOTAL_SECONDS - remaining) / TOTAL_SECONDS) * 100);
        progressEl.style.width = pct + '%';
        if (remaining <= 0) {
          revealPassOrDownload();
        }
      }, 1000);
    });

    document.addEventListener('visibilitychange', updateStatusView);
    window.addEventListener('blur', updateStatusView);
    window.addEventListener('focus', updateStatusView);

    copyBtn.addEventListener('click', function () {
      const code = passValEl.textContent.trim();
      if (!code) return;
      navigator.clipboard.writeText(code).then(function () {
        copyBtn.textContent = '✅ Đã Copy Mã!';
        setTimeout(function () {
          copyBtn.textContent = '📋 Copy Mã Mở Khóa';
        }, 2000);
      });
    });

    loadRelatedLispCards();
  }

  function setup116SingleFileTimers(useTimer) {
    const article = document.getElementById('post-article');
    if (!article) return;
    const links = Array.from(article.querySelectorAll('a[href*="drive.google.com"]'));
    if (links.length === 0) return;

    if (!useTimer) {
      links.forEach(function (btn) {
        btn.setAttribute('target', '_blank');
        btn.setAttribute('rel', 'noopener noreferrer');
      });
      return;
    }

    let activeLink = null;
    let activeTimer = null;
    let activeRemaining = 0;

    links.forEach(function (btn) {
      btn.dataset.driveUrl = btn.href;
      btn.removeAttribute('target');
      btn.href = 'javascript:void(0)';

      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (btn.dataset.unlocked === '1') {
          window.open(btn.dataset.driveUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        if (activeLink && activeLink !== btn) {
          alert('Vui lòng chờ đếm ngược file hiện tại xong (còn ' + activeRemaining + 's) rồi tải file tiếp theo!');
          return;
        }
        if (activeLink === btn) return;

        activeLink = btn;
        activeRemaining = 15;
        btn.style.background = '#d97706';
        btn.textContent = '⏳ Chờ ' + activeRemaining + 's...';

        activeTimer = setInterval(function () {
          if (document.hidden || !document.hasFocus()) {
            btn.textContent = '⏸ Tạm dừng (' + activeRemaining + 's)';
            return;
          }
          activeRemaining -= 1;
          if (activeRemaining > 0) {
            btn.textContent = '⏳ Chờ ' + activeRemaining + 's...';
            return;
          }
          clearInterval(activeTimer);
          activeTimer = null;
          activeLink = null;
          btn.dataset.unlocked = '1';
          btn.style.background = '#0284c7';
          btn.textContent = '⬇️ Mở Link Tải';
          window.open(btn.dataset.driveUrl, '_blank', 'noopener,noreferrer');
        }, 1000);
      });
    });
  }

  async function loadRelatedLispCards(custom116Url) {
    const wrap = document.getElementById('thc-related-lisp-section');
    if (!wrap) return;
    try {
      const res = await fetch('/api/public/store?t=' + Date.now());
      const data = await res.json();
      const prods = (data && Array.isArray(data.products) ? data.products : [])
        .filter(p => p && p.isActive !== false && p.id !== 'prod_course_2d' && p.category !== 'Khóa học');

      const floatBtn = document.getElementById('thc-floating-116-btn');
      if (floatBtn && !custom116Url) {
        const combo116 = prods.find(p => String(p.name || '').toLowerCase().includes('116 lisp'));
        if (combo116) {
          floatBtn.href = '/?lisp=' + encodeURIComponent(combo116.id);
        }
      }
      if (prods.length === 0) return;

      wrap.innerHTML = `
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; box-shadow: 0 2px 10px rgba(15,23,42,0.04);">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px;">
            <span style="display:inline-block;width:4px;height:20px;background:#0284c7;border-radius:4px;"></span>
            <h3 style="margin: 0; font-size: 1.08rem; color: #0f172a;">⚡ Tiện Ích LispCAD Hỗ Trợ Nhanh (Bấm vào biểu tượng để xem chi tiết)</h3>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px;">
            ${prods.map(p => {
              const img = p.imageUrl || (Array.isArray(p.images) && p.images[0]) || '';
              const desc = (p.description || '').replace(/<[^>]+>/g, '').trim();
              const shortDesc = desc.length > 95 ? desc.slice(0, 95) + '...' : desc;
              return `
                <a href="/?lisp=${encodeURIComponent(p.id)}" style="text-decoration: none; color: inherit; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; transition: transform 0.15s, border-color 0.15s;" onmouseover="this.style.transform='translateY(-2px)';this.style.borderColor='#0284c7';" onmouseout="this.style.transform='none';this.style.borderColor='#e2e8f0';">
                  <div style="position: relative; height: 118px; background: #0f172a; overflow: hidden;">
                    ${img ? `<img src="${img}" alt="${p.name}" style="width: 100%; height: 100%; object-fit: cover; display: block;">` : ''}
                    <div style="position: absolute; right: 8px; bottom: 8px; background: #0284c7; color: #fff; border-radius: 8px; padding: 4px 8px; font-size: 0.72rem; font-weight: 900; line-height: 1.1; text-align: center; box-shadow: 0 2px 6px rgba(0,0,0,0.35);">
                      L<br><span style="font-size: 0.62rem;">LISP</span>
                    </div>
                  </div>
                  <div style="padding: 12px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                      <div style="font-weight: 800; font-size: 0.88rem; color: #0f172a; line-height: 1.35; margin-bottom: 6px; text-transform: uppercase;">${p.name}</div>
                      <div style="font-size: 0.8rem; color: #64748b; line-height: 1.4;">${shortDesc}</div>
                    </div>
                    <div style="margin-top: 10px; font-size: 0.8rem; font-weight: 700; color: #0284c7;">
                      👁️ Xem chi tiết &rarr;
                    </div>
                  </div>
                </a>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } catch (_) {}
  }

  function setupBlogPwaInstall() {
    if (!document.querySelector('link[rel="manifest"]')) {
      const m = document.createElement('link');
      m.rel = 'manifest';
      m.href = '/manifest.json';
      document.head.appendChild(m);
    }
    if (!document.querySelector('link[rel="icon"]')) {
      const ic = document.createElement('link');
      ic.rel = 'icon';
      ic.type = 'image/png';
      ic.href = '/images/app-icon-192.png';
      document.head.appendChild(ic);
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    if (isStandalone) return;

    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });

    window.installTinHocClickBlogApp = async function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') deferredPrompt = null;
        return;
      }
      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      let modal = document.getElementById('pwa-guide-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'pwa-guide-modal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;';
        modal.onclick = (ev) => { if (ev.target === modal) modal.style.display = 'none'; };
        modal.innerHTML = `
          <div style="background:#ffffff;color:#0f172a;max-width:420px;width:100%;border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.35);text-align:center;position:relative;">
            <span onclick="document.getElementById('pwa-guide-modal').style.display='none'" style="position:absolute;top:12px;right:16px;font-size:1.5rem;cursor:pointer;color:#64748b;">&times;</span>
            <img src="/images/app-icon-192.png" alt="TinHocClick App" style="width:72px;height:72px;border-radius:16px;border:1px solid #e2e8f0;margin-bottom:10px;box-shadow:0 4px 12px rgba(2,132,199,0.2);">
            <h3 style="margin:0 0 8px 0;font-size:1.15rem;color:#0f172a;">📲 Cài Đặt App TinHocClick Về Máy</h3>
            <div id="pwa-guide-body" style="text-align:left;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:0.9rem;color:#334155;line-height:1.6;"></div>
            <button type="button" onclick="document.getElementById('pwa-guide-modal').style.display='none'" style="margin-top:16px;width:100%;background:#0284c7;color:#fff;border:none;border-radius:8px;padding:10px;font-weight:700;cursor:pointer;">Đã hiểu</button>
          </div>
        `;
        document.body.appendChild(modal);
      }
      const bodyEl = document.getElementById('pwa-guide-body');
      bodyEl.innerHTML = isIos
        ? '1. Bấm biểu tượng <strong>Chia sẻ (⎋)</strong> ở thanh dưới trình duyệt Safari.<br>2. Chọn <strong>"Thêm vào Màn hình chính" (Add to Home Screen)</strong> &rarr; bấm <strong>Thêm</strong>.'
        : '1. Bấm biểu tượng <strong>Cài đặt (🖥️+)</strong> ở góc phải thanh địa chỉ Chrome/Edge (hoặc bấm menu <strong>⋮</strong>).<br>2. Chọn <strong>"Cài đặt AutoCAD Tin Học Click" (Install App)</strong> để đưa biểu tượng ra màn hình chính.';
      modal.style.display = 'flex';
    };

    const nav = document.querySelector('.blog-nav');
    if (nav && !document.getElementById('thc-blog-app-bar')) {
      const bar = document.createElement('div');
      bar.id = 'thc-blog-app-bar';
      bar.style.cssText = 'max-width:1080px;margin:12px auto 0 auto;padding:0 18px;';
      bar.innerHTML = `
        <div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;box-shadow:0 2px 10px rgba(15,23,42,0.05);">
          <button type="button" onclick="installTinHocClickBlogApp()" style="flex:1 1 240px;max-width:420px;display:inline-flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(135deg,#0284c7 0%,#0369a1 100%);color:#ffffff;border:none;border-radius:10px;padding:10px 18px;font-size:0.95rem;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(2,132,199,0.28);">
            <img src="/images/app-icon-192.png" alt="App" style="width:24px;height:24px;border-radius:6px;background:#fff;object-fit:cover;">
            <span>📲 Tải App TinHocClick Về Máy</span>
          </button>
          <a href="/?tab=lispcad" style="flex:1 1 220px;max-width:340px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#0f766e;color:#ffffff;text-decoration:none;border-radius:10px;padding:10px 16px;font-size:0.92rem;font-weight:800;">
            ⚡ Xem Toàn Bộ Kho LispCAD
          </a>
        </div>
      `;
      nav.insertAdjacentElement('afterend', bar);
    }

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      const bar = document.getElementById('thc-blog-app-bar');
      if (bar) bar.style.display = 'none';
    });
  }

  setupBlogPwaInstall();

  if (!window.__thcLangSwitchLoaded && !document.querySelector('script[src*="/js/lang-switch.js"]')) {
    const ls = document.createElement('script');
    ls.src = '/js/lang-switch.js';
    document.body.appendChild(ls);
  }

  window.initThcUnlockWidget = renderUnlockWidget;
  if (!window.THC_MANUAL_UNLOCK_INIT) {
    renderUnlockWidget({});
  }
})();
