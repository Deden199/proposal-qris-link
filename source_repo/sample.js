(function () {
  function ensureJquery(cb) {
    if (window.jQuery) return cb(window.jQuery);
    var s = document.createElement('script');
    s.src = 'https://code.jquery.com/jquery-3.6.0.min.js';
    s.onload = () => cb(window.jQuery);
    document.head.appendChild(s);
  }

  ensureJquery(function ($) {
    const PROXY_BASE = 'http://localhost:3000/proxy'; // sesuaikan
    let currentOrder = null;
    let pollTimer = null;

    const $form = $("form[action*='/deposit']").first();
    const $amount = $('#deposit-amount');
    const $payment = $('#payment');
    const $bank = $('#destination-bank-deposit');
    const $submit = $('#submit-depo');

    const ORIGINAL = {
      qrSrc: $('#account-image-holder').attr('src'),
      bankName: $('#bank-name-holder-deposit').text(),
      accName: $('#account-name-holder-deposit').text(),
      noteText: $('#bank_account_note').text(),
      noteVal: $('#destination-note').val(),
    };

    // ========= Inject Launcx UI Style =========
    (function injectLauncxStyle() {
      if (document.getElementById('launcx-deposit-style')) return;
      const css = `
        #launcx-deposit-card {
          border-radius: 14px;
          background: linear-gradient(135deg, #0f172a, #020617);
          padding: 14px 16px;
          margin-top: 10px;
          color: #e5e7eb;
          box-shadow: 0 18px 45px rgba(15,23,42,0.55);
          border: 1px solid rgba(148,163,184,0.35);
          position: relative;
          overflow: hidden;
        }
        #launcx-deposit-card::before {
          content: '';
          position: absolute;
          inset: -40%;
          background:
            radial-gradient(circle at 0 0, rgba(56,189,248,0.15), transparent 55%),
            radial-gradient(circle at 100% 0, rgba(129,140,248,0.14), transparent 55%),
            radial-gradient(circle at 100% 100%, rgba(52,211,153,0.12), transparent 55%);
          opacity: 0.9;
          pointer-events: none;
        }
        #launcx-deposit-inner {
          position: relative;
          z-index: 1;
        }
        .launcx-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 10px;
        }
        .launcx-title {
          font-size: 14px;
          font-weight: 600;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          color: #e5e7eb;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .launcx-title-dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: radial-gradient(circle at 30% 30%, #a5b4fc, #4f46e5);
          box-shadow: 0 0 10px rgba(129,140,248,0.9);
        }
        .launcx-badge {
          font-size: 11px;
          padding: 3px 9px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.6);
          background: linear-gradient(135deg, rgba(15,23,42,0.9), rgba(15,23,42,0.8));
          color: #cbd5f5;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
        }
        .launcx-badge span {
          font-size: 14px;
        }
        .launcx-status-chip {
          font-size: 11px;
          padding: 3px 8px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .launcx-status-chip-idle {
          background: rgba(15,23,42,0.9);
          border: 1px solid rgba(148,163,184,0.65);
          color: #e5e7eb;
        }
        .launcx-status-chip-wait {
          background: rgba(30,64,175,0.95);
          border: 1px solid rgba(129,140,248,0.85);
          color: #e5e7eb;
        }
        .launcx-status-chip-success {
          background: rgba(22,163,74,0.95);
          border: 1px solid rgba(74,222,128,0.9);
          color: #ecfdf5;
        }
        .launcx-status-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: #22c55e;
          box-shadow: 0 0 8px rgba(34,197,94,0.95);
        }
        .launcx-status-dot-wait {
          background: #facc15;
          box-shadow: 0 0 8px rgba(250,204,21,0.95);
        }
        .launcx-status-dot-idle {
          background: #6b7280;
          box-shadow: 0 0 4px rgba(148,163,184,0.8);
        }
        .launcx-card-body {
          display: flex;
          gap: 14px;
          align-items: flex-start;
          flex-wrap: wrap;
        }
        .launcx-qr-area {
          flex: 0 0 auto;
          min-width: 170px;
          text-align: center;
        }
        .launcx-qr-frame {
          padding: 10px;
          border-radius: 14px;
          background: radial-gradient(circle at 0 0, rgba(15,23,42,1), rgba(15,23,42,0.85));
          border: 1px solid rgba(148,163,184,0.7);
          box-shadow: 0 12px 30px rgba(15,23,42,0.9);
          display: inline-block;
        }
        .launcx-qr-frame img {
          max-width: 260px;
          border-radius: 10px;
          background: #020617;
        }
        .launcx-qr-caption {
          margin-top: 6px;
          font-size: 11px;
          color: #9ca3af;
        }
        .launcx-qr-caption strong {
          color: #e5e7eb;
        }
        .launcx-step-area {
          flex: 1 1 220px;
          font-size: 11px;
          color: #d1d5db;
        }
        .launcx-step-title {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          margin-bottom: 4px;
          color: #e5e7eb;
        }
        .launcx-step-hint {
          font-size: 11px;
          color: #9ca3af;
          margin-bottom: 6px;
        }
        .launcx-step-list {
          list-style: none;
          padding-left: 0;
          margin: 0;
        }
        .launcx-step-list li {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin-bottom: 4px;
        }
        .launcx-step-bullet {
          width: 16px;
          height: 16px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.85);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          color: #e5e7eb;
          flex-shrink: 0;
          background: rgba(15,23,42,0.95);
        }
        .launcx-step-text strong {
          color: #e5e7eb;
        }
        .launcx-foot {
          margin-top: 8px;
          font-size: 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          color: #9ca3af;
        }
        .launcx-foot span {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .launcx-foot-logo {
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #e5e7eb;
          opacity: 0.9;
        }
        .launcx-foot-pill {
          font-size: 10px;
          padding: 2px 7px;
          border-radius: 999px;
          background: rgba(15,23,42,0.95);
          border: 1px solid rgba(148,163,184,0.7);
        }

        @media (max-width: 768px) {
          #launcx-deposit-card {
            padding: 12px 12px;
          }
          .launcx-card-body {
            flex-direction: column;
          }
          .launcx-qr-frame img {
            max-width: 210px;
          }
        }
      `;
      const style = document.createElement('style');
      style.id = 'launcx-deposit-style';
      style.textContent = css;
      document.head.appendChild(style);
    })();

    // ========= Build Launcx QR Card =========
    (function buildLauncxCard() {
      const $img = $('#account-image-holder');
      if (!$img.length) return;

      if ($('#launcx-deposit-card').length) return;

      const $wrapTarget = $img.parent();

      const cardHtml = `
        <div id="launcx-deposit-card">
          <div id="launcx-deposit-inner">
            <div class="launcx-card-header">
              <div class="launcx-title">
                <span class="launcx-title-dot"></span>
                <span>Launcx Smart Deposit</span>
              </div>
              <div>
                <span class="launcx-badge">
                  <span>●</span>
                  Auto QRIS
                </span>
                <span id="launcx-status-chip" class="launcx-status-chip launcx-status-chip-idle">
                  <span id="launcx-status-dot" class="launcx-status-dot launcx-status-dot-idle"></span>
                  <span id="launcx-status-text">Masukkan nominal & pilih Bank Transfer + QRIS</span>
                </span>
              </div>
            </div>
            <div class="launcx-card-body">
              <div class="launcx-qr-area">
                <div class="launcx-qr-frame">
                  <!-- Existing QR image will be moved here -->
                </div>
                <div class="launcx-qr-caption">
                  <strong id="launcx-qr-label">QR Asli Website</strong><br/>
                  <span id="launcx-qr-sub-label">QR akan berubah otomatis ke Launcx saat metode sesuai.</span>
                </div>
              </div>
              <div class="launcx-step-area">
                <div class="launcx-step-title">Cara pakai QRIS Launcx</div>
                <div class="launcx-step-hint">
                  Nominal & metode deposit akan terkunci hanya untuk order ini. Cek lagi sebelum scan QR.
                </div>
                <ol class="launcx-step-list">
                  <li>
                    <span class="launcx-step-bullet">1</span>
                    <div class="launcx-step-text">
                      Masukkan <strong>nominal deposit</strong> lalu pilih
                      <strong>Bank Transfer &mdash; QRIS</strong>.
                    </div>
                  </li>
                  <li>
                    <span class="launcx-step-bullet">2</span>
                    <div class="launcx-step-text">
                      Scan QR Launcx dengan aplikasi <strong>e-wallet / m-banking</strong> kamu.
                    </div>
                  </li>
                  <li>
                    <span class="launcx-step-bullet">3</span>
                    <div class="launcx-step-text">
                      Setelah pembayaran <strong>sukses</strong>, sistem akan
                      <strong>otomatis mengirim deposit</strong> ke akun kamu.
                    </div>
                  </li>
                </ol>
              </div>
            </div>
            <div class="launcx-foot">
              <span>
                <span class="launcx-foot-pill">Realtime status</span>
              </span>
              <span class="launcx-foot-logo">Launcx</span>
            </div>
          </div>
        </div>
      `;

      const $card = $(cardHtml);
      const $frame = $card.find('.launcx-qr-frame');

      $img.appendTo($frame);

      $wrapTarget.after($card);
    })();

    function setStatus(mode, text) {
      const $chip = $('#launcx-status-chip');
      const $dot = $('#launcx-status-dot');
      const $txt = $('#launcx-status-text');
      if (!$chip.length) return;

      $chip
        .removeClass('launcx-status-chip-idle launcx-status-chip-wait launcx-status-chip-success');
      $dot
        .removeClass('launcx-status-dot-idle launcx-status-dot-wait')
        .addClass('launcx-status-dot');

      if (mode === 'wait') {
        $chip.addClass('launcx-status-chip-wait');
        $dot.addClass('launcx-status-dot-wait');
      } else if (mode === 'success') {
        $chip.addClass('launcx-status-chip-success');
      } else {
        $chip.addClass('launcx-status-chip-idle');
        $dot.addClass('launcx-status-dot-idle');
      }

      if (text) $txt.text(text);
    }

    function setQrLabel(isLauncx, orderId) {
      const $label = $('#launcx-qr-label');
      const $sub = $('#launcx-qr-sub-label');
      if (!$label.length) return;

      if (isLauncx) {
        $label.text('QRIS Launcx Aktif');
        $sub.text(
          orderId
            ? 'Scan QR ini, lalu tunggu deposit kamu diproses otomatis. Order: ' + orderId
            : 'Scan QR ini, lalu tunggu deposit kamu diproses otomatis.'
        );
      } else {
        $label.text('QR Asli Website');
        $sub.text('QR akan berubah otomatis ke Launcx saat metode & nominal sudah sesuai.');
      }
    }

    function getPlayerId() {
      const txt = $('.user-info .user-welcome span').first().text() || '';
      const m = txt.match(/hi,\s*(.+)/i);
      const name = (m && m[1] ? m[1] : '').trim();
      return name || 'guest_' + Date.now();
    }

    function isBankTransferQr() {
      const payText = $payment.find('option:selected').text().toLowerCase();
      const bankOpt = $bank.find('option:selected');
      const bankCode = (bankOpt.data('bank-code') || '').toString().toUpperCase();
      return (
        payText.indexOf('bank transfer') !== -1 &&
        bankCode === 'QRIS'
      );
    }

    function getAmountValue() {
      const raw = ($amount.val() || '').toString();
      const num = parseInt(raw.replace(/[^0-9]/g, ''), 10);
      return isNaN(num) ? 0 : num;
    }

    function restoreArthurIfNeeded() {
      if (currentOrder && currentOrder.status === 'SUCCESS') return;

      $('#account-image-holder').attr('src', ORIGINAL.qrSrc);
      $('#bank-name-holder-deposit').text(ORIGINAL.bankName);
      $('#account-name-holder-deposit').text(ORIGINAL.accName);
      $('#bank_account_note').text(ORIGINAL.noteText);
      $('#destination-note').val(ORIGINAL.noteVal).prop('readonly', false);

      $('#launcx-wait-btn').remove();
      $submit.show();

      currentOrder = null;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }

      setStatus('idle', 'Masukkan nominal & pilih Bank Transfer + QRIS');
      setQrLabel(false);
    }

    function showWaitingButton() {
      if ($('#launcx-wait-btn').length) return;
      $submit.hide();
      const $btn = $(
        '<button id="launcx-wait-btn" type="button" class="btn btn-secondary btn-block btn-lg" disabled>' +
          '<span class="launcx-spinner" style="display:inline-block;width:14px;height:14px;border-radius:999px;border:2px solid rgba(226,232,240,0.4);border-top-color:#e5e7eb;margin-right:6px;vertical-align:-2px;animation:launcx-spin 0.75s linear infinite;"></span>' +
          'Menyiapkan QRIS Launcx...' +
        '</button>'
      );
      $submit.after($btn);

      if (!document.getElementById('launcx-spinner-style')) {
        const s = document.createElement('style');
        s.id = 'launcx-spinner-style';
        s.textContent = `
          @keyframes launcx-spin {
            to { transform: rotate(360deg); }
          }
        `;
        document.head.appendChild(s);
      }
    }

    function createOrderIfNeeded() {
      const amount = getAmountValue();
      if (!isBankTransferQr()) {
        restoreArthurIfNeeded();
        return;
      }
      if (!amount) {
        restoreArthurIfNeeded();
        return;
      }

      if (currentOrder && currentOrder.status === 'PENDING' && currentOrder.amount === amount) {
        return;
      }

      const playerId = getPlayerId();
      showWaitingButton();
      setStatus('wait', 'Membuat order QRIS Launcx...');

      console.log('[Launcx QRIS] create payment', { amount, playerId });

      fetch(PROXY_BASE + '/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price: amount, playerId, flow: 'forza-web' }),
      })
        .then((res) => res.json())
        .then((json) => {
          if (!json.success) throw new Error(json.message || 'Create payment gagal');
          const data = json.result || json;
          if (!data.orderId || !data.qrPayload) {
            throw new Error('Response tidak lengkap dari proxy/Launcx');
          }

          currentOrder = {
            orderId: data.orderId,
            playerId,
            amount,
            status: 'PENDING',
          };

          const qrUrl =
            'https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=' +
            encodeURIComponent(data.qrPayload);

          $('#account-image-holder').attr('src', qrUrl);
          $('#bank-name-holder-deposit').text('QRIS (Launcx)');
          $('#account-name-holder-deposit').text('LAUNCX QRIS');
          $('#bank_account_note').text(
            'Scan QR ini lalu tunggu, deposit akan diproses otomatis. Order: ' +
              data.orderId
          );
          $('#destination-note')
            .val('LAUNCX ORDER: ' + data.orderId)
            .prop('readonly', true);

          setStatus('wait', 'QRIS siap. Silakan scan & selesaikan pembayaran di e-wallet / m-banking.');
          setQrLabel(true, data.orderId);

          startPolling();
        })
        .catch((err) => {
          console.error('[Launcx QRIS] ERROR create order:', err);
          alert('Error Launcx: ' + (err.message || err));
          restoreArthurIfNeeded();
        });
    }

    function startPolling() {
      if (!currentOrder) return;
      if (pollTimer) clearInterval(pollTimer);

      pollTimer = setInterval(() => {
        fetch(
          PROXY_BASE +
            '/payments/' +
            encodeURIComponent(currentOrder.orderId) +
            '/status?playerId=' +
            encodeURIComponent(currentOrder.playerId)
        )
          .then((res) => res.json())
          .then((json) => {
            if (!json.success) return;
            const status = (json.result?.status || '').toUpperCase();

            if (status === 'SUCCESS') {
              currentOrder.status = 'SUCCESS';
              clearInterval(pollTimer);
              pollTimer = null;

              $('#launcx-wait-btn').text('Pembayaran diterima, memproses deposit...');
              setStatus('success', 'Pembayaran diterima! Form akan mengirim deposit ke akun kamu.');
              setQrLabel(true, currentOrder.orderId);

              setTimeout(() => {
                console.log('[Launcx QRIS] auto submit deposit form');
                $form.off('submit.launcx-block');
                $form.trigger('submit');
              }, 1200);
            }
          })
          .catch((err) => {
            console.error('[Launcx QRIS] polling error:', err);
          });
      }, 3000);
    }

    function recheck() {
      createOrderIfNeeded();
    }

    $payment.on('change.launcx', recheck);
    $bank.on('change.launcx', recheck);
    $amount.on('keyup.launcx change.launcx', function () {
      const amount = getAmountValue();
      if (!amount) {
        restoreArthurIfNeeded();
        return;
      }
      recheck();
    });

    $form.on('submit.launcx-block', function (e) {
      if (currentOrder && currentOrder.status === 'PENDING' && isBankTransferQr()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        alert(
          'Silakan selesaikan pembayaran QRIS terlebih dahulu. ' +
            'Deposit akan dikirim otomatis setelah pembayaran berhasil.'
        );
      }
    });

    setStatus('idle', 'Masukkan nominal & pilih Bank Transfer + QRIS');
    console.log(
      '[Launcx QRIS] Injection ready (Bank Transfer + QRIS, auto submit setelah callback, UI enhanced).'
    );
  });
})();
