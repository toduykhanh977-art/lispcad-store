(function () {
  const TOTAL_SECONDS = 30;

  function renderUnlockWidget(options) {
    const opts = options || {};
    const host = document.getElementById('thc-pass-unlock-box');
    if (!host) return;

    const slug = opts.slug || '';
    const hasDownloadLink = Boolean(opts.hasDownloadLink);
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
      setup116SingleFileTimers();
      loadRelatedLispCards(opts.ctaUrl || '');
      return;
    }

    const titleText = hasDownloadLink
      ? '📥 Tải Tài Liệu / File CAD Miễn Phí'
      : '🔐 Lấy Mã Mở Khóa Tài Liệu / File PDF Miễn Phí';
    const descText = hasDownloadLink
      ? 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để mở khóa link tải file.'
      : 'Bấm nút bên dưới và giữ trang này hiển thị trong <strong>30 giây</strong> để nhận mật khẩu giải nén / mở khóa tài liệu.';
    const btnText = hasDownloadLink
      ? '📥 Bấm Vào Đây Để Tải File Miễn Phí (30s)'
      : '🔑 Bấm Vào Đây Để Lấy Mã Mở Khóa';

    host.innerHTML = `
      <div id="thc-related-lisp-section" style="margin-top: 28px;"></div>
      <div style="margin-top: 24px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; border: 1px solid #334155; border-radius: 14px; padding: 24px 20px; text-align: center; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);">
        <div style="font-size: 1.15rem; font-weight: 800; color: #38bdf8; margin-bottom: 6px;">
          ${titleText}
        </div>
        <p style="margin: 0 0 16px 0; font-size: 0.92rem; color: #cbd5e1;">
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

        <div id="thc-pass-result" style="display: none; max-width: 460px; margin: 10px auto 0 auto; background: #052e16; border: 1px solid #22c55e; border-radius: 12px; padding: 16px;">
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
              ✅ ĐÃ MỞ KHÓA LINK TẢI FILE THÀNH CÔNG!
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

    let remaining = TOTAL_SECONDS;
    let timerId = null;
    let isCounting = false;

    function isUserViewing() {
      return !document.hidden && document.hasFocus();
    }

    function updateStatusView() {
      if (!isCounting) return;
      if (isUserViewing()) {
        statusEl.style.color = '#93c5fd';
        statusEl.textContent = '⏳ Đang đếm ngược... Vui lòng ở lại trang này.';
      } else {
        statusEl.style.color = '#fbbf24';
        statusEl.textContent = '⏸ Đang tạm dừng! Hãy mở lại trang này để đồng hồ tiếp tục đếm.';
      }
    }

    async function finishCountdown() {
      isCounting = false;
      clearInterval(timerId);
      timerId = null;
      countdownPanel.style.display = 'none';
      resultPanel.style.display = 'block';
      try {
        const q = slug ? ('?slug=' + encodeURIComponent(slug)) : '';
        const res = await fetch('/api/public/blog-pass' + q);
        const data = await res.json();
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
        passModeBox.style.display = 'block';
        passValEl.textContent = 'T8cK3wH9nQ5x';
      }
    }

    startBtn.addEventListener('click', function () {
      if (isCounting) return;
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
          finishCountdown();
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

  function setup116SingleFileTimers() {
    const article = document.getElementById('post-article');
    if (!article) return;
    const links = Array.from(article.querySelectorAll('a[href*="drive.google.com"]'));
    if (links.length === 0) return;

    let activeLink = null;
    let activeTimer = null;
    let activeRemaining = 0;

    function showMultiDownloadModal(secLeft) {
      let modal = document.getElementById('thc-116-limit-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'thc-116-limit-modal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
        modal.innerHTML = `
          <div style="background:#ffffff;max-width:440px;width:100%;border-radius:16px;padding:24px 20px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.35);border:1px solid #cbd5e1;">
            <div style="font-size:2rem;margin-bottom:8px;">⏳</div>
            <h3 style="margin:0 0 10px 0;color:#0f172a;font-size:1.15rem;">Chỉ Tải Lần Lượt Được Từng File!</h3>
            <p id="thc-116-limit-msg" style="margin:0 0 18px 0;color:#475569;font-size:0.93rem;line-height:1.55;"></p>
            <a id="thc-116-limit-cta" href="/?search=116%20lisp" style="display:block;background:linear-gradient(135deg,#16a34a 0%,#0284c7 100%);color:#ffffff;text-decoration:none;font-weight:800;font-size:0.95rem;padding:13px 16px;border-radius:10px;box-shadow:0 4px 14px rgba(2,132,199,0.35);margin-bottom:10px;">
              📥 BẤM VÀO ĐÂY ĐỂ TẢI 116 LISP CÙNG 1 LÚC
            </a>
            <button type="button" id="thc-116-limit-close" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:8px;padding:8px 18px;font-weight:700;cursor:pointer;font-size:0.88rem;">
              Đóng để chờ tiếp
            </button>
          </div>
        `;
        document.body.appendChild(modal);
        modal.addEventListener('click', function (ev) {
          if (ev.target === modal) modal.style.display = 'none';
        });
        document.getElementById('thc-116-limit-close').addEventListener('click', function () {
          modal.style.display = 'none';
        });
      }
      const floatBtn = document.getElementById('thc-floating-116-btn');
      const ctaEl = document.getElementById('thc-116-limit-cta');
      if (ctaEl && floatBtn) ctaEl.href = floatBtn.href;
      const msgEl = document.getElementById('thc-116-limit-msg');
      if (msgEl) {
        msgEl.innerHTML = 'Bạn đang đếm ngược tải 1 file khác (còn <strong>' + secLeft + ' giây</strong>).<br>Vui lòng chờ hết 15s mới tải được file tiếp theo, <strong>HOẶC</strong> bấm vào nút bên dưới để tải trọn bộ <strong>116 Lisp cùng 1 lúc</strong>!';
      }
      modal.style.display = 'flex';
    }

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
          showMultiDownloadModal(activeRemaining);
          return;
        }
        if (activeLink === btn) {
          return;
        }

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

  window.initThcUnlockWidget = renderUnlockWidget;
  if (!window.THC_MANUAL_UNLOCK_INIT) {
    renderUnlockWidget({});
  }
})();
