// bots/idnsAutoApprove.js

import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PANEL_URL = process.env.IDNS_PANEL_URL;

// helper delay
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let browser;
let page;

/**
 * Ensure browser & page exist.
 * Launch hanya sekali, setelah itu reuse browser + tab yang sama.
 */
async function ensureBrowser() {
  if (browser && page) return { browser, page };

  if (!PANEL_URL) {
    throw new Error('IDNS_PANEL_URL belum di-set di .env');
  }

  browser = await puppeteer.launch({
    headless: false, // pertama kali biar kamu bisa lihat & login manual
    userDataDir: path.join(__dirname, '../idns-profile'),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  page = await browser.newPage();

  // 🔥 AUTO-ACCEPT ALERT / CONFIRM
  page.on('dialog', async (dialog) => {
    console.log('[BOT] Dialog muncul:', dialog.message());
    try {
      await dialog.accept();
      console.log('[BOT] Dialog di-OK-kan otomatis');
    } catch (e) {
      console.log('[BOT] Gagal accept dialog:', e?.message || e);
    }
  });

  return { browser, page };
}

// Helper: buka halaman pending deposit
async function openPendingDeposits() {
  const { page } = await ensureBrowser();
  await page.goto(PANEL_URL, { waitUntil: 'networkidle2' });
  // NOTE: run pertama kali di sini kamu login manual + 2FA.
  await sleep(1500);
  return page;
}

/**
 * Scan tabel pending deposit, balikin list row yg kebaca
 * (optional, bisa dipakai buat debug manual)
 * @returns [{depositId, username, notesText, hasApprove, hasReject}]
 */
export async function scanPendingDeposits() {
  const page = await openPendingDeposits();

  const rows = await page.evaluate(() => {
    const result = [];
    const table = document.querySelector('table#dataTable');
    if (!table) return result;

    const trs = table.querySelectorAll('tbody tr');
    trs.forEach((tr) => {
      const tds = tr.querySelectorAll('td');
      if (tds.length < 9) return;

      const usernameTd    = tds[1]; // kolom Username
      const notesTd       = tds[6]; // kolom Notes
      const aksiApproveTd = tds[8]; // kolom Aksi (Approve)
      const aksiRejectTd  = tds[9] || tds[8];

      const username  = (usernameTd.innerText || '').trim();
      const notesText = (notesTd.innerText || '').trim();

      const approveSpan = aksiApproveTd.querySelector('span[onclick^="approve("]') ||
                          aksiApproveTd.querySelector('.btn-approve');
      const rejectSpan  = aksiRejectTd.querySelector('span[onclick^="reject("]') ||
                          aksiRejectTd.querySelector('.label.warning');

      let depositId = null;
      if (approveSpan) {
        const onclick = approveSpan.getAttribute('onclick') || '';
        const match = onclick.match(/approve\((\d+)\)/);
        if (match) depositId = match[1];
      }

      if (!username && !notesText && !depositId) return;

      result.push({
        depositId,
        username,
        notesText,
        hasApprove: !!approveSpan,
        hasReject: !!rejectSpan,
      });
    });

    return result;
  });

  return rows;
}

/**
 * Klik Approve berdasarkan username + amount (+ orderId kalau ada).
 * Ada RETRY/polling karena data pending suka telat muncul.
 */
export async function approveByUsernameAndOrderId({ username, orderId, amount }) {
  const maxAttempts = 6;      // berapa kali coba (misal 6x)
  const delayMs = 3000;       // jarak antar percobaan (3 detik)

  console.log('[BOT] Mulai auto-approve dengan retry', {
    username,
    orderId,
    amount,
    maxAttempts,
    delayMs,
  });

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const page = await openPendingDeposits();
    console.log(`[BOT] Attempt ${attempt}/${maxAttempts} untuk`, {
      username,
      orderId,
      amount,
    });

    const matchFound = await page.evaluate(
      ({ username, orderId, amount }) => {
        const table = document.querySelector('table#dataTable');
        if (!table) return false;

        const trs = table.querySelectorAll('tbody tr');

        const targetUsername = (username || '').toLowerCase();
        const targetAmount = Number(amount || 0);
        const targetAmountMinor = targetAmount * 100; // 25000 → 2.500.000

        for (const tr of trs) {
          const tds = tr.querySelectorAll('td');
          if (tds.length < 9) continue;

          const usernameTd    = tds[1]; // Username
          const jumlahTd      = tds[3]; // Jumlah
          const notesTd       = tds[6]; // Notes
          const aksiApproveTd = tds[8]; // Aksi Approve

          const usernameText = (usernameTd.innerText || '').trim();
          const notesText    = (notesTd.innerText || '').trim();
          const jumlahText   = (jumlahTd.innerText || '').trim();

          // contoh "25,000.00" → "2500000" (minor unit)
          const cleanAmount = jumlahText.replace(/[^0-9]/g, '');
          const rowAmountMinor = cleanAmount ? parseInt(cleanAmount, 10) : 0;

          const rowUsernameLower = usernameText.toLowerCase();

          // 1) username harus cocok (case-insensitive)
          if (rowUsernameLower !== targetUsername) continue;

          // 2) amount minor harus cocok juga
          if (targetAmount > 0 && rowAmountMinor !== targetAmountMinor) continue;

          // 3) orderId kalau ada di notes, bonus (tidak wajib)
          if (orderId && !notesText.includes(orderId)) {
            // kalau mau orderId wajib, bisa `continue;` di sini
            // continue;
          }

          const approveSpan =
            aksiApproveTd.querySelector('span[onclick^="approve("]') ||
            aksiApproveTd.querySelector('.btn-approve');

          if (approveSpan) {
            approveSpan.click();
            return true;
          }
        }
        return false;
      },
      { username, orderId, amount }
    );

    if (matchFound) {
      console.log('[BOT] Row ketemu, klik Approve, attempt', attempt);

      // kalau mereka pakai swal, ini tetep aman, kalau tidak ya cuma timeout
      try {
        await page.waitForSelector('.swal2-confirm, .btn-confirm', { timeout: 3000 });
        await page.click('.swal2-confirm, .btn-confirm');
      } catch (_) {
        // kalau swal tidak ada, ignore
      }

      // dialog native sudah ditangani oleh page.on('dialog') di ensureBrowser()
      await sleep(1500);

      console.log('[BOT] Approve selesai untuk', username, orderId);
      return true;
    }

    console.log(
      `[BOT] Attempt ${attempt}/${maxAttempts}: row belum ketemu untuk`,
      username,
      orderId,
      'amount:',
      amount
    );

    if (attempt < maxAttempts) {
      console.log('[BOT] Tunggu dan coba lagi...');
      await sleep(delayMs);
    }
  }

  console.log(
    '[BOT] Gagal auto-approve: tidak menemukan row setelah',
    maxAttempts,
    'attempt'
  );
  return false;
}

/**
 * Klik Tolak (reject) berdasarkan username + orderId (di notes)
 * (sekarang tidak dipakai oleh server.js, tapi disimpan kalau nanti perlu)
 */
export async function rejectByUsernameAndOrderId({ username, orderId }) {
  const page = await openPendingDeposits();

  const matchFound = await page.evaluate(
    ({ username, orderId }) => {
      const table = document.querySelector('table#dataTable');
      if (!table) return false;

      const trs = table.querySelectorAll('tbody tr');
      for (const tr of trs) {
        const tds = tr.querySelectorAll('td');
        if (tds.length < 9) continue;

        const usernameTd    = tds[1];
        const notesTd       = tds[6];
        const aksiRejectTd  = tds[9] || tds[8];

        const usernameText = (usernameTd.innerText || '').trim();
        const notesText    = (notesTd.innerText || '').trim();

        if (usernameText.toLowerCase() !== (username || '').toLowerCase()) continue;
        if (!notesText.includes(orderId)) continue;

        const rejectSpan =
          aksiRejectTd.querySelector('span[onclick^="reject("]') ||
          aksiRejectTd.querySelector('.label.warning');

        if (rejectSpan) {
          rejectSpan.click();
          return true;
        }
      }
      return false;
    },
    { username, orderId }
  );

  if (!matchFound) {
    console.log('[BOT] Reject: row tidak ditemukan untuk', username, orderId);
    return false;
  }

  console.log('[BOT] Reject klik, cek modal konfirmasi (kalau ada)...');
  try {
    await page.waitForSelector('.swal2-confirm, .btn-confirm', { timeout: 3000 });
    await page.click('.swal2-confirm, .btn-confirm');
  } catch (_) {
    // swal tidak ada → ignore
  }
  await sleep(1500);

  console.log('[BOT] Reject selesai untuk', username, orderId);
  return true;
}

/**
 * DIPANGGIL HANYA SEKALI WAKTU AWAL (dari server.js)
 * tujuannya cuma buka panel supaya kamu bisa login + 2FA.
 */
export async function devOpenPanel() {
  const page = await openPendingDeposits();
  console.log(
    '[BOT] devOpenPanel: panel pending deposit sudah dibuka. Jika diminta login, silakan login + 2FA.'
  );
  return page;
}
