// server.js

import "dotenv/config";
import express from "express";
import cors from "cors";
import axios from "axios";
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { approveByUsernameAndOrderId, devOpenPanel } from "./bots/idnsAutoApprove.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ====== FIX: SERVE STATIC PUBLIC ======
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// akses: http://host:PORT/idnsport.js  -> file: ./public/idnsport.js
app.use(express.static(path.join(__dirname, "public")));

// ====== ENV CONFIG ======
const PORT = process.env.PORT || 3000;

const LAUNCX_ENV = process.env.LAUNCX_ENV || "staging";
const LAUNCX_API_KEY = process.env.LAUNCX_API_KEY || "";
const LAUNCX_CALLBACK_SECRET = process.env.LAUNCX_CALLBACK_SECRET || "";

// Base URL sesuai guide
const LAUNCX_BASE =
  process.env.LAUNCX_BASE ||
  (LAUNCX_ENV === "production"
    ? "https://launcx.com/api/v1"
    : "https://launcx.com/api/v1");

// Callback config (REGISTER di dashboard Launcx → callback URL ini)
const CALLBACK_PATH = process.env.CALLBACK_PATH || "/callback/launcx/forza/qris";
const PUBLIC_URL = process.env.PUBLIC_URL || "";

// ====== IN-MEMORY ORDER STORE (bisa diganti Redis nanti) ======
const orders = new Map();

// ====== AXIOS INSTANCE UNTUK LAUNCX ======
const launcxApi = axios.create({
  baseURL: LAUNCX_BASE,
  headers: {
    "Content-Type": "application/json",
    "x-api-key": LAUNCX_API_KEY,
  },
});

// inject x-timestamp di setiap request
launcxApi.interceptors.request.use((cfg) => {
  cfg.headers["x-timestamp"] = Date.now().toString();
  return cfg;
});

// ====== VERIFY CALLBACK (sesuai guide: X-Callback-Signature + CALLBACK_SECRET) ======
function verifyCallback(body, signature) {
  if (!signature || !LAUNCX_CALLBACK_SECRET) return false;
  const payload = JSON.stringify(body || {});
  const expected = crypto
    .createHmac("sha256", LAUNCX_CALLBACK_SECRET)
    .update(payload)
    .digest("hex");
  return signature === expected;
}

// ====== CREATE PAYMENT (dipanggil script injeksi di browser) ======
app.post("/proxy/payments", async (req, res) => {
  try {
    const { price, playerId, flow = "embed" } = req.body || {};

    if (!price || !playerId) {
      return res.status(400).json({
        success: false,
        message: "price & playerId wajib diisi",
      });
    }

    if (!LAUNCX_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "LAUNCX_API_KEY belum dikonfigurasi",
      });
    }

    console.log("====================================================");
    console.log("[Proxy] ENV:", { LAUNCX_ENV, LAUNCX_BASE });
    console.log("[Proxy] POST /payments ke Launcx");
    console.log("[Proxy] body:", { price, playerId, flow });

    const launcxRes = await launcxApi.post(
      "/payments",
      {
        price: Number(price),
        playerId,
        flow, // "embed" atau "redirect" / "forza-web"
      },
      { validateStatus: () => true }
    );

    console.log("[Proxy] Response status:", launcxRes.status);
    console.log("[Proxy] Response body  :", launcxRes.data);

    // Menurut guide: 201 Created untuk embed
    if (launcxRes.status !== 201 && launcxRes.status !== 200) {
      return res.status(500).json({
        success: false,
        message: "Gagal create payment (status bukan 201/200)",
        launcxStatus: launcxRes.status,
        launcxData: launcxRes.data,
      });
    }

    const data =
      launcxRes.data?.data ||
      launcxRes.data?.result?.data ||
      launcxRes.data?.result ||
      launcxRes.data;

    if (!data || !data.orderId) {
      return res.status(500).json({
        success: false,
        message: "Respon Launcx tidak mengandung orderId",
        launcxData: launcxRes.data,
      });
    }

    // simpan order di memory
    orders.set(data.orderId, {
      orderId: data.orderId,
      playerId: data.playerId || playerId, // nanti dipakai untuk username panel
      amount: data.totalAmount || Number(price),
      status: "PENDING",
      createdAt: new Date().toISOString(),
      paidAt: null,
    });

    return res.json({
      success: true,
      result: data, // { orderId, checkoutUrl, qrPayload, playerId, totalAmount }
    });
  } catch (err) {
    console.error("===== Create payment error =====");
    console.error("Error message:", err.message || err);
    console.error("Error response:", err.response?.data);

    return res.status(500).json({
      success: false,
      message: "Gagal create payment",
      error: err.message || String(err),
      launcxStatus: err.response?.status || null,
      launcxData: err.response?.data || null,
    });
  }
});

// ====== STATUS CHECK (dipolling oleh script injeksi) ======
app.get("/proxy/payments/:orderId/status", (req, res) => {
  const { orderId } = req.params;
  const record = orders.get(orderId);

  if (!record) {
    return res.json({
      success: true,
      result: { status: "UNKNOWN" },
    });
  }

  res.json({ success: true, result: record });
});

// ====== CALLBACK DARI LAUNCX ======
app.post(CALLBACK_PATH, (req, res) => {
  console.log("===== [Callback] DARI LAUNCX =====");
  console.log("[Callback] body   :", req.body);

  const sig =
    req.headers["x-callback-signature"] ||
    req.headers["X-Callback-Signature"] ||
    req.headers["x-callback-signature".toLowerCase()];

  if (!verifyCallback(req.body, sig)) {
    console.log("Invalid callback signature");
    return res.status(401).json({ success: false, message: "Invalid signature" });
  }

  const orderId = req.body.orderId;
  const rawStatus = req.body.status || "";
  const status = rawStatus.toString().toUpperCase();

  console.log("[Callback] Parsed:", { orderId, status });

  if (!orderId) {
    console.log("[Callback] orderId tidak ada di payload, skip.");
    return res.json({ success: false, message: "orderId missing" });
  }

  if (!orders.has(orderId)) {
    console.log("[Callback] order belum ada di map, buat baru sebagai UNKNOWN");
    orders.set(orderId, {
      orderId,
      playerId: req.body.playerId || null,
      amount: req.body.totalAmount || null,
      status: "UNKNOWN",
      createdAt: new Date().toISOString(),
      paidAt: null,
    });
  }

  const record = orders.get(orderId);

  const successStatuses = ["SUCCESS", "PAID", "SETTLED", "COMPLETED"];
  const isSuccess = successStatuses.includes(status);

  record.status = isSuccess ? "SUCCESS" : status || "FAILED";
  record.paidAt = new Date().toISOString();
  orders.set(orderId, record);

  console.log("[Callback] Record setelah update:", record);

  // === AUTO APPROVE via BOT ===
  if (isSuccess) {
    const username = record.playerId; // harus sama dg kolom Username di panel

    if (!username) {
      console.log("[Callback] Tidak ada playerId/username di record, skip auto-approve:", orderId);
    } else {
      console.log("[Callback] Status sukses, jalankan auto-approve di panel:", username, orderId);

      approveByUsernameAndOrderId({ username, orderId, amount: record.amount })
        .then((ok) => console.log("[Callback] Auto-approve selesai:", ok))
        .catch((err) => console.error("[Callback] Gagal auto-approve:", err));
    }
  }

  res.json({ success: true });
});

// ====== START SERVER ======
app.listen(PORT, () => {
  console.log("Proxy listening on:", PORT);
  console.log("Public URL    :", PUBLIC_URL || "(belum di-set)");
  console.log("Callback PATH :", CALLBACK_PATH);
  console.log(
    "Callback full URL (daftarkan di Launcx Dashboard):",
    PUBLIC_URL ? `${PUBLIC_URL}${CALLBACK_PATH}` : "(set PUBLIC_URL dulu)"
  );
});

// ====== AUTO OPEN PANEL ON SERVER START ======
setTimeout(() => {
  console.log("[INIT] Membuka panel admin untuk login awal...");
  devOpenPanel()
    .then(() => {
      console.log("[INIT] Panel admin sudah dibuka oleh bot, silakan login + 2FA jika diminta.");
    })
    .catch((err) => {
      console.error("[INIT] Gagal membuka panel:", err);
    });
}, 1500);
