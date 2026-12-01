(function () {
  const TOTAL_SECONDS = 30;

  function renderUnlockWidget(options) {
    const opts = options || {};
    const host = document.getElementById('thc-pass-unlock-box');
    if (!host) return;

    const slug = opts.slug || '';
    const hasDownloadLink = Boolean(opts.hasDownloadLink);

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
      <div style="margin-top: 32px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; border: 1px solid #334155; border-radius: 14px; padding: 24px 20px; text-align: center; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);">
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
          return;
        }
        passModeBox.style.display = 'block';
        passValEl.textContent = (data && data.pass) ? data.pass : 'T8cK3wH9nQ5x';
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
  }

  window.initThcUnlockWidget = renderUnlockWidget;
  if (!window.THC_MANUAL_UNLOCK_INIT) {
    renderUnlockWidget({});
  }
})();
