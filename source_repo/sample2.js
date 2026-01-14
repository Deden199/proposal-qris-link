(function () {
  function ensureJquery(cb) {
    if (window.jQuery) return cb(window.jQuery);
    var s = document.createElement("script");
    s.src = "https://code.jquery.com/jquery-3.6.0.min.js";
    s.onload = () => cb(window.jQuery);
    document.head.appendChild(s);
  }

  ensureJquery(function ($) {
    const PROXY_BASE = "http://localhost:3000/proxy";
    console.log("[Launcx QRIS] Using proxy:", PROXY_BASE);

    $(function () {
      const $paymentSelect = $("#payment");
      const $bankSelect = $("#destination-bank-deposit");
      const $amount = $("#deposit-amount");
      const $note = $("#destination-note");

      const $bankNameRow = $("#bank-name-holder-deposit").closest(".row");
      const $accNameRow = $("#account-name-holder-deposit").closest(".row");
      const $accNumberRow = $("#account-number-holder-deposit").closest(".row");
      const $copyBtnRow = $("#copy-button-holder").closest(".row");
      const $qrWrap = $("#image-barcode-wraper");
      const $qrImg = $("#account-image-holder");
      const $noteWrap = $("#account-note-wraper");
      const $bankAccountNote = $("#bank_account_note");
      const $qrisAccountNote = $("#qr_account_note");

      let creating = false;
      let appliedOrderId = null;

      function getPlayerId() {
        const txt = $(".user-info .user-welcome span").first().text() || "";
        const m = txt.match(/hi,\s*(.+)/i);
        const name = m && m[1] ? m[1].trim() : "";
        const finalName = name || "guest_" + Date.now();
        console.log("[Launcx QRIS] playerId:", finalName);
        return finalName;
      }

      function isQrisBankTransferSelected() {
        const payOpt = $paymentSelect.find("option:selected");
        const slug = (payOpt.data("payment-slug") || "").toString().toLowerCase();

        const bankOpt = $bankSelect.find("option:selected");
        const bankName = (
          bankOpt.data("bank-name") ||
          bankOpt.text() ||
          ""
        )
          .toString()
          .toUpperCase();

        return slug === "bank-transfer" && bankName.indexOf("QRIS") !== -1;
      }

      function showAllOriginal() {
        $bankNameRow.show();
        $accNameRow.show();
        $accNumberRow.show();
        $copyBtnRow.show();
        $qrWrap.show();
        $noteWrap.show();
      }

      function setWaitingState(message) {
        // hide semua detail bank + QR bawaan supaya Arthur tidak kelihatan
        $bankNameRow.hide();
        $accNameRow.hide();
        $accNumberRow.hide();
        $copyBtnRow.hide();
        $qrWrap.hide();

        // kosongkan warning lama di qr_account_note
        $qrisAccountNote.text("");

        $bankAccountNote.html(
          '<span style="font-size:12px;color:#64748b;">' +
            (message ||
              "Masukkan nominal deposit terlebih dahulu untuk menampilkan QRIS Launcx.") +
          "</span>"
        );
        $note.prop("readonly", false); // user masih boleh tulis sendiri kalau mau
      }

      function setLoadingState() {
        // tetap sembunyikan detail & QR, ganti dengan info “memproses”
        $bankNameRow.hide();
        $accNameRow.hide();
        $accNumberRow.hide();
        $copyBtnRow.hide();
        $qrWrap.hide();

        $bankAccountNote.html(
          '<span style="font-size:12px;color:#64748b;">' +
            "Sedang membuat QRIS Launcx, mohon tunggu sebentar..." +
          "</span>"
        );
        $qrisAccountNote.text("");
      }

      function setLauncxState(data) {
        const total = data.totalAmount || data.price || 0;

        // isi field bank dengan branding Launcx
        $("#bank-name-holder-deposit").text("QRIS Launcx");
        $("#account-name-holder-deposit").text("LAUNCX");
        $("#account-number-holder-deposit").val(data.orderId || "");

        // note di-lock dengan orderId
        $note
          .val("Order Launcx: " + (data.orderId || ""))
          .prop("readonly", true);

        // QR dari qrPayload
        const qrUrl =
          "https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=" +
          encodeURIComponent(data.qrPayload);

        const img = new Image();
        img.onload = function () {
          $qrImg.attr("src", qrUrl);
          $qrWrap.show();

          $bankNameRow.show();
          $accNameRow.show();
          $accNumberRow.show();
          $copyBtnRow.show();

          $bankAccountNote.html(
            '<span style="font-size:12px;color:#64748b;">' +
              "QRIS Launcx aktif. Deposit sudah tercatat sebagai pending, " +
              "silakan selesaikan pembayaran sebelum QR kadaluarsa." +
            "</span>"
          );

          console.log(
            "[Launcx QRIS] QR Launcx diterapkan (orderId:",
            data.orderId,
            ", total:",
            total,
            ")"
          );
        };
        img.src = qrUrl;
      }

      function resetLauncxState() {
        creating = false;
        appliedOrderId = null;
        // kembalikan tampilan standar (biar script bawaan urus)
        showAllOriginal();
        $bankAccountNote.text("");
        $qrisAccountNote.text("");
        $note.prop("readonly", false);
      }

      async function createLauncxOrderIfNeeded() {
        if (!isQrisBankTransferSelected()) {
          resetLauncxState();
          return;
        }

        const raw = ($amount.val() || "0").toString();
        const price = parseInt(raw.replace(/[^0-9]/g, ""), 10) || 0;

        if (!price) {
          setWaitingState();
          appliedOrderId = null;
          return;
        }

        if (creating || appliedOrderId) {
          // lagi proses / sudah ada order untuk state ini
          return;
        }

        setLoadingState();
        creating = true;

        const playerId = getPlayerId();
        console.log("[Launcx QRIS] Create payment →", {
          url: PROXY_BASE + "/payments",
          price,
          playerId,
        });

        try {
          const res = await fetch(PROXY_BASE + "/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ price, playerId, flow: "embed" }),
          });

          const text = await res.text();
          let json;
          try {
            json = JSON.parse(text);
          } catch (e) {
            console.error("[Launcx QRIS] Raw response (bukan JSON):", text);
            throw new Error("Proxy response bukan JSON (status " + res.status + ")");
          }
          console.log("[Launcx QRIS] Response JSON:", json);

          const apiPayload = json.result || json;
          const data = apiPayload.data || apiPayload;

          if (!data || !data.orderId || !data.qrPayload) {
            throw new Error("Data order/QR tidak lengkap dari API");
          }

          appliedOrderId = data.orderId;
          setLauncxState(data);
        } catch (err) {
          console.error("[Launcx QRIS] ERROR:", err);
          alert("Error QRIS Launcx: " + (err.message || err));
          resetLauncxState();
        } finally {
          creating = false;
        }
      }

      // trigger awal setelah halaman siap
      setTimeout(createLauncxOrderIfNeeded, 800);

      // respon terhadap perubahan user
      $paymentSelect.on("change.launcx", function () {
        resetLauncxState();
        // begitu user pilih Bank Transfer + QRIS, langsung sembunyikan Arthur
        setTimeout(createLauncxOrderIfNeeded, 200);
      });

      $bankSelect.on("change.launcx", function () {
        resetLauncxState();
        setTimeout(createLauncxOrderIfNeeded, 200);
      });

      $amount.on("input.launcx", function () {
        // tiap kali nominal berubah, kita anggap butuh order baru
        creating = false;
        appliedOrderId = null;
        setTimeout(createLauncxOrderIfNeeded, 300);
      });

      // polling pelan2 buat jaga2 kalau script bawaan mereka overwrite DOM
      setInterval(function () {
        if (isQrisBankTransferSelected()) {
          createLauncxOrderIfNeeded();
        }
      }, 1500);

      console.log(
        "[Launcx QRIS] Injection ready (sembunyikan QR Arthur, Note=orderId Launcx, dengan loading & transisi halus)."
      );
    });
  });
})();
