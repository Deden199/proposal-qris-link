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
      if (currentOrder && currentOrder.status === 'SUCCESS') return; // kalau sudah sukses biarkan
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
    }

    function showWaitingButton() {
      if ($('#launcx-wait-btn').length) return;
      $submit.hide();
      const $btn = $(
        '<button id="launcx-wait-btn" type="button" class="btn btn-secondary btn-block btn-lg" disabled>Menunggu pembayaran Launcx...</button>'
      );
      $submit.after($btn);
    }

    function createOrderIfNeeded() {
      const amount = getAmountValue();
      if (!isBankTransferQr()) {
        restoreArthurIfNeeded();
        return;
      }
      if (!amount) {
        // nominal 0 → jangan apa2, biarkan Arthur
        restoreArthurIfNeeded();
        return;
      }

      // kalau sudah punya order PENDING dengan nominal sama → tidak usah re-create
      if (currentOrder && currentOrder.status === 'PENDING' && currentOrder.amount === amount) {
        return;
      }

      const playerId = getPlayerId();
      showWaitingButton();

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

          // update tampilan jadi Launcx tapi masih model iSports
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

              // submit form deposit asli → baru sekarang pending muncul di back office
              setTimeout(() => {
                console.log('[Launcx QRIS] auto submit deposit form');
                $form.off('submit.launcx-block'); // lepas blokir
                $form.trigger('submit');
              }, 1200);
            }
          })
          .catch((err) => {
            console.error('[Launcx QRIS] polling error:', err);
          });
      }, 3000);
    }

    // ======== Hook event ========
    function recheck() {
      createOrderIfNeeded();
    }

    $payment.on('change.launcx', recheck);
    $bank.on('change.launcx', recheck);
    $amount.on('keyup.launcx change.launcx', function () {
      const amount = getAmountValue();
      if (!amount) {
        // kosong → balik Arthur
        restoreArthurIfNeeded();
        return;
      }
      recheck();
    });

    // Blok submit manual kalau masih PENDING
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

    console.log(
      '[Launcx QRIS] Injection ready (Bank Transfer + QRIS, auto submit setelah callback).'
    );
  });
})();
