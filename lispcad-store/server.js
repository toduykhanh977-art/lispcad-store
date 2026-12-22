const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const cookieParser = require("cookie-parser");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, "data", "db.json");
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");

// Đảm bảo thư mục lưu trữ tồn tại
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Cấu hình Multer để upload ảnh QR và file Lisp
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const safeName = Date.now() + "_" + Math.round(Math.random() * 1e4) + ext;
    cb(null, safeName);
  }
});
const upload = multer({ storage });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// Route phục vụ file upload: kiểm tra ổ đĩa local, nếu không có tự kéo từ MongoDB Atlas về
app.get("/uploads/:filename", async (req, res, next) => {
  const filename = req.params.filename;
  const localPath = path.join(UPLOAD_DIR, filename);

  const ext = path.extname(filename).toLowerCase();
  let mimeType = "image/png";
  if (ext === ".jpg" || ext === ".jpeg") mimeType = "image/jpeg";
  else if (ext === ".gif") mimeType = "image/gif";
  else if (ext === ".svg") mimeType = "image/svg+xml";
  else if (ext === ".pdf") mimeType = "application/pdf";
  else if (ext === ".lsp") mimeType = "text/plain";

  if (fs.existsSync(localPath)) {
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "public, max-age=31536000");
    return fs.createReadStream(localPath).pipe(res);
  }

  if (filesCollection) {
    try {
      const fileDoc = await filesCollection.findOne({ filename });
      if (fileDoc && fileDoc.data) {
        res.setHeader("Content-Type", fileDoc.contentType || fileDoc.mimetype || mimeType);
        res.setHeader("Cache-Control", "public, max-age=31536000");
        try { fs.writeFileSync(localPath, fileDoc.data.buffer || fileDoc.data); } catch (e) {}
        return res.send(fileDoc.data.buffer || fileDoc.data);
      }
    } catch (e) {
      console.error("Lỗi lấy file từ MongoDB:", e.message);
    }
  }

  next();
});

function escapeHtmlAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Inject Open Graph / SEO meta động khi chia sẻ link ?lisp=... hoặc ?doc=... lên Zalo, Facebook, Messenger
app.get(["/", "/index.html"], (req, res, next) => {
  const lispId = String(req.query.lisp || "").trim();
  const docId = String(req.query.doc || req.query.filecad || "").trim();
  if (!lispId && !docId) return next();

  try {
    const db = readDb();
    const item = lispId
      ? (db.products || []).find(p => p.id === lispId)
      : (db.documents || []).find(d => d.id === docId);

    if (!item) return next();

    const indexPath = path.join(__dirname, "public", "index.html");
    let html = fs.readFileSync(indexPath, "utf8");

    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
    const host = req.get("host") || "tinhocclick.com";
    const origin = `${proto}://${host}`;

    const rawTitle = (item.name || item.title || "LispCAD Tin Học Click").trim();
    const fullTitle = `${rawTitle} - Tin Học Click`;

    const cmdPrefix = item.commands ? `Lệnh: ${item.commands} | ` : "";
    const cleanDesc = String(item.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const fullDesc = (cmdPrefix + cleanDesc).slice(0, 220) || "Công cụ AutoLISP / Tài liệu AutoCAD chuẩn tại TinHocClick.com";

    let rawImg = (Array.isArray(item.images) && item.images.length > 0 && item.images[0])
      ? item.images[0]
      : (item.imageUrl || "/images/app-icon-512.png");
    rawImg = String(rawImg).trim();
    const fullImg = rawImg.startsWith("http") ? rawImg : `${origin}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`;

    const paramKey = lispId ? "lisp" : (req.query.filecad ? "filecad" : "doc");
    const pageUrl = `${origin}/?${paramKey}=${encodeURIComponent(lispId || docId)}`;

    const eTitle = escapeHtmlAttr(fullTitle);
    const eDesc = escapeHtmlAttr(fullDesc);
    const eImg = escapeHtmlAttr(fullImg);
    const eUrl = escapeHtmlAttr(pageUrl);

    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${eTitle}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*>/i, `<meta name="description" content="${eDesc}">`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*>/i, `<meta property="og:title" content="${eTitle}">`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*>/i, `<meta property="og:description" content="${eDesc}">`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*>/i, `<meta property="og:image" content="${eImg}">`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*>/i, `<meta property="og:url" content="${eUrl}">`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*>/i, `<meta name="twitter:title" content="${eTitle}">`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*>/i, `<meta name="twitter:description" content="${eDesc}">`)
      .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*>/i, `<meta name="twitter:image" content="${eImg}">`);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(html);
  } catch (e) {
    return next();
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.use("/files", express.static(path.join(__dirname, "files")));

// Helper đọc/ghi Database JSON & Đồng bộ Đám mây MongoDB Atlas Vĩnh Viễn
const { MongoClient } = require("mongodb");
const MONGODB_URI = process.env.MONGODB_URI || "mongodb+srv://toduykhanh977_db_user:2odZaj6HuCQI7PzQ@cluster0.vg5hm2a.mongodb.net/lispcad?retryWrites=true&w=majority";

let mongoClient = null;
let mongoDb = null;
let storeCollection = null;
let filesCollection = null;
let dbCache = null;

async function persistFileToMongo(file) {
  if (!file || !filesCollection) return;
  try {
    const dataBuffer = fs.readFileSync(file.path);
    await filesCollection.replaceOne(
      { filename: file.filename },
      {
        filename: file.filename,
        mimetype: file.mimetype || "image/png",
        data: dataBuffer,
        size: file.size,
        uploadedAt: new Date()
      },
      { upsert: true }
    );
    console.log(`☁️ [MongoDB] Đã lưu file vĩnh viễn: ${file.filename}`);
  } catch (err) {
    console.error("Lỗi lưu file lên MongoDB:", err.message);
  }
}

function readDbFromFile() {
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    return JSON.parse(raw);
  } catch (e) {
    return {
      adminPassword: "admin",
      paymentSettings: {
        mode: "strict",
        bankName: "MBBank",
        accountNumber: "0329778016",
        accountHolder: "TO DUY KHANH",
        qrImageUrl: "",
        transferSyntax: "LISPCAD"
      },
      products: [],
      documents: [],
      courses: [],
      orders: []
    };
  }
}

async function initMongo() {
  try {
    mongoClient = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await mongoClient.connect();
    mongoDb = mongoClient.db("lispcad");
    storeCollection = mongoDb.collection("store_state");
    filesCollection = mongoDb.collection("uploaded_files");
    console.log("🚀 [MongoDB Atlas] Kết nối đám mây thành công!");

    // Đồng bộ dữ liệu mới nhất từ MongoDB Atlas về bộ nhớ cache
    const cloudData = await storeCollection.findOne({ _id: "main_db" });
    if (cloudData) {
      delete cloudData._id;
      dbCache = cloudData;
      try {
        fs.writeFileSync(DB_PATH, JSON.stringify(cloudData, null, 2), "utf8");
      } catch (e) {}
      console.log(`📦 [MongoDB Atlas] Đã nạp ${dbCache.products?.length || 0} sản phẩm và ${dbCache.documents?.length || 0} tài liệu từ đám mây!`);
    } else {
      const local = readDbFromFile();
      await storeCollection.replaceOne({ _id: "main_db" }, { ...local, _id: "main_db" }, { upsert: true });
      dbCache = local;
      console.log("📦 [MongoDB Atlas] Đã khởi tạo dữ liệu ban đầu lên đám mây!");
    }
  } catch (err) {
    console.warn("⚠️ [MongoDB Atlas] Chưa kết nối được đám mây, sử dụng file db.json dự phòng:", err.message);
  }
}

// Khởi chạy kết nối ngay khi nạp file
initMongo();

function readDb() {
  if (dbCache) {
    return JSON.parse(JSON.stringify(dbCache));
  }
  return readDbFromFile();
}

function writeDb(data) {
  dbCache = JSON.parse(JSON.stringify(data));
  // 1. Ghi vào file local làm dự phòng
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf8");
  } catch (e) {
    console.error("Lỗi ghi file local:", e);
  }
  // 2. Tự động lưu vĩnh viễn lên đám mây MongoDB Atlas
  if (storeCollection) {
    storeCollection.replaceOne({ _id: "main_db" }, { ...data, _id: "main_db" }, { upsert: true })
      .then(() => console.log("☁️ [MongoDB Atlas] ĐÃ LƯU VĨNH VIỄN LÊN ĐÁM MÂY THÀNH CÔNG!"))
      .catch(err => console.error("❌ [MongoDB Atlas] Lỗi lưu đám mây:", err.message));
  }
}

// API Khôi phục / Nạp toàn bộ dữ liệu từ file backup JSON
app.post("/api/admin/restore-db", requireAdmin, (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ error: "Dữ liệu backup không hợp lệ" });
  }
  const db = readDb();
  if (incoming.products) db.products = incoming.products;
  if (incoming.documents) db.documents = incoming.documents;
  if (incoming.courses) db.courses = incoming.courses;
  if (incoming.lessons) db.lessons = incoming.lessons;
  if (incoming.paymentSettings) db.paymentSettings = incoming.paymentSettings;
  if (incoming.users) db.users = incoming.users;
  writeDb(db);
  res.json({ success: true, message: "Đã khôi phục dữ liệu thành công lên đám mây MongoDB Atlas!" });
});

// Middleware xác thực Admin
function requireAdmin(req, res, next) {
  const token = req.cookies.admin_auth || req.headers.authorization;
  const db = readDb();
  if (token && token === "auth_" + db.adminPassword) {
    return next();
  }
  return res.status(401).json({ error: "Chưa đăng nhập quyền Admin" });
}

// ==========================================
// HỆ THỐNG GỬI EMAIL THÔNG BÁO TỰ ĐỘNG (GMAIL)
// ==========================================
function getEmailConfig(db) {
  const saved = (db && db.emailSettings) ? db.emailSettings : {};
  const notifyEmail = (saved.notifyEmail || process.env.NOTIFY_EMAIL || "khanhksxd30@gmail.com").trim();
  const smtpUser = (saved.smtpUser || process.env.SMTP_USER || notifyEmail).trim();
  const smtpAppPassword = (saved.smtpAppPassword || process.env.SMTP_PASS || "").replace(/\s+/g, "");
  const webhookEmailUrl = (saved.webhookEmailUrl || process.env.EMAIL_WEBHOOK_URL || "").trim();
  return {
    enabled: saved.enabled !== false,
    notifyEmail,
    smtpUser,
    smtpAppPassword,
    webhookEmailUrl,
    notifyOnPaid: saved.notifyOnPaid !== false,
    notifyOnDownload: false
  };
}

function getOrderItemNames(order) {
  if (order && Array.isArray(order.items) && order.items.length > 0) {
    return order.items.map(it => it.name || it.title || it.id).filter(Boolean).join(", ");
  }
  return (order && order.productName) ? order.productName : "Sản phẩm CAD";
}

function formatVietnamTime(dateInput) {
  try {
    return new Date(dateInput || Date.now()).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  } catch (e) {
    return new Date().toLocaleString("vi-VN");
  }
}

async function sendAdminNotificationEmail(db, { subject, html }) {
  const cfg = getEmailConfig(db);
  if (!cfg.enabled) {
    return { sent: false, reason: "Thông báo Email đang tắt" };
  }

  // Ưu tiên 1: Gửi qua Google Apps Script Webhook (HTTPS cổng 443 - không bao giờ bị Render Free chặn)
  if (cfg.webhookEmailUrl) {
    try {
      const resp = await fetch(cfg.webhookEmailUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: cfg.notifyEmail,
          subject,
          html
        })
      });
      const text = await resp.text();
      if (resp.ok) {
        console.log(`📧 [Email Webhook] Đã gửi thông báo tới ${cfg.notifyEmail}: ${subject}`);
        return { sent: true };
      }
      console.error("❌ [Email Webhook] Lỗi HTTP:", resp.status, text);
      return { sent: false, reason: `Webhook lỗi ${resp.status}: ${text}` };
    } catch (err) {
      console.error("❌ [Email Webhook] Lỗi kết nối:", err.message);
      return { sent: false, reason: err.message };
    }
  }

  // Ưu tiên 2: Gửi qua SMTP Gmail (dành cho localhost hoặc Render gói trả phí)
  if (!cfg.notifyEmail || !cfg.smtpUser || !cfg.smtpAppPassword) {
    console.log("⚠️ [Email] Chưa cấu hình Link Google Apps Script hoặc Mật khẩu ứng dụng Gmail:", subject);
    return { sent: false, reason: "Chưa cấu hình Link Google Apps Script (khuyên dùng trên Render Free)" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      family: 4,
      connectionTimeout: 10000,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpAppPassword
      }
    });

    await transporter.sendMail({
      from: `"AutoCAD Tin Học Click" <${cfg.smtpUser}>`,
      to: cfg.notifyEmail,
      subject,
      html
    });
    console.log(`📧 [Email] Đã gửi thông báo tới ${cfg.notifyEmail}: ${subject}`);
    return { sent: true };
  } catch (err) {
    console.error("❌ [Email] Lỗi gửi Gmail:", err.message);
    return { sent: false, reason: err.message };
  }
}

function notifyOrderPaid(order, db) {
  const cfg = getEmailConfig(db);
  if (!cfg.notifyOnPaid) return;
  const itemNames = getOrderItemNames(order);
  const itemsListHtml = (order.items && order.items.length > 0)
    ? order.items.map(it => `<li><strong>${it.name || it.title}</strong> — ${Number(it.price || 0).toLocaleString()}đ</li>`).join("")
    : `<li><strong>${order.productName}</strong> — ${Number(order.amount || 0).toLocaleString()}đ</li>`;

  const subject = `[Đã Thanh Toán] ${itemNames} - Đơn #${order.orderCode}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: #0284c7; color: #ffffff; padding: 16px 20px;">
        <h2 style="margin: 0; font-size: 18px;">💰 KHÁCH HÀNG ĐÃ CHUYỂN TIỀN THÀNH CÔNG</h2>
      </div>
      <div style="padding: 20px; color: #0f172a; line-height: 1.6;">
        <p style="margin-top: 0;">Hệ thống vừa ghi nhận thanh toán thành công cho đơn hàng <strong>#${order.orderCode}</strong>:</p>
        <div style="background: #f0f9ff; border-left: 4px solid #0284c7; padding: 12px 15px; margin: 14px 0; border-radius: 4px;">
          <div style="font-size: 13px; color: #0369a1; font-weight: bold; margin-bottom: 4px;">SẢN PHẨM / FILE CAD / TÀI LIỆU KHÁCH MUA:</div>
          <ul style="margin: 4px 0 0 18px; padding: 0;">${itemsListHtml}</ul>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #64748b; width: 150px;">Tổng số tiền:</td><td style="padding: 6px 0; font-weight: bold; color: #dc2626;">${Number(order.amount || 0).toLocaleString()}đ</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Tên khách hàng:</td><td style="padding: 6px 0; font-weight: bold;">${order.customerName || "Khách hàng"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Số điện thoại:</td><td style="padding: 6px 0;">${order.customerPhone || "Không có"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Email khách:</td><td style="padding: 6px 0;">${order.customerEmail || "Không có"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Hình thức nhận:</td><td style="padding: 6px 0;">${order.deliveryMethod === "zalo" ? "Nhận qua Zalo" : "Tải trực tiếp trên Web"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Thời gian:</td><td style="padding: 6px 0;">${formatVietnamTime()}</td></tr>
        </table>
      </div>
    </div>
  `;
  sendAdminNotificationEmail(db, { subject, html });
}

function notifyOrderDownloaded(order, product, db) {
  const cfg = getEmailConfig(db);
  if (!cfg.notifyOnDownload) return;
  const itemNames = getOrderItemNames(order);
  const downloadedTitle = (product && (product.name || product.title)) ? (product.name || product.title) : itemNames;
  const totalDl = product ? (Number(product.downloadCount) || 1) : 1;

  const subject = `[Khách Đã Tải File] ${downloadedTitle} - Đơn #${order.orderCode}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: #16a34a; color: #ffffff; padding: 16px 20px;">
        <h2 style="margin: 0; font-size: 18px;">📥 KHÁCH HÀNG VỪA TẢI FILE ĐÃ MUA VỀ</h2>
      </div>
      <div style="padding: 20px; color: #0f172a; line-height: 1.6;">
        <p style="margin-top: 0;">Khách hàng của đơn <strong>#${order.orderCode}</strong> vừa bấm tải file về máy:</p>
        <div style="background: #f0fdf4; border-left: 4px solid #16a34a; padding: 12px 15px; margin: 14px 0; border-radius: 4px;">
          <div style="font-size: 13px; color: #15803d; font-weight: bold; margin-bottom: 4px;">TÊN FILE CAD / LISP / TÀI LIỆU VỪA TẢI:</div>
          <div style="font-size: 16px; font-weight: bold; color: #0f172a;">${downloadedTitle}</div>
          ${order.items && order.items.length > 1 ? `<div style="font-size: 13px; color: #475569; margin-top: 6px;">Đơn gồm: ${itemNames}</div>` : ""}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #64748b; width: 150px;">Mã đơn hàng:</td><td style="padding: 6px 0; font-weight: bold;">#${order.orderCode}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Tên khách hàng:</td><td style="padding: 6px 0; font-weight: bold;">${order.customerName || "Khách hàng"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Số điện thoại:</td><td style="padding: 6px 0;">${order.customerPhone || "Không có"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Email khách:</td><td style="padding: 6px 0;">${order.customerEmail || "Không có"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Tổng lượt tải SP:</td><td style="padding: 6px 0; font-weight: bold; color: #0284c7;">${totalDl.toLocaleString()} lượt</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;">Thời gian tải:</td><td style="padding: 6px 0;">${formatVietnamTime()}</td></tr>
        </table>
      </div>
    </div>
  `;
  sendAdminNotificationEmail(db, { subject, html });
}

// Helper tự động kích hoạt Khóa học khi đơn hàng được thanh toán (PAID)
function completeOrderPaid(order, db) {
  const wasPaid = order.status === "PAID";
  order.status = "PAID";
  if (!wasPaid) {
    notifyOrderPaid(order, db);
  }
  const hasCourse = (order.items && order.items.some(it => it.id === "prod_course_2d")) || order.productId === "prod_course_2d";
  if (hasCourse) {
    if (!db.users) db.users = [];
    let user = null;
    if (order.userId) {
      user = db.users.find(u => u.id === order.userId);
    }
    if (!user && order.customerPhone) {
      user = db.users.find(u => u.phone === order.customerPhone);
    }
    if (!user && order.customerEmail) {
      user = db.users.find(u => u.email === order.customerEmail);
    }

    if (user) {
      if (!user.enrolledCourses) user.enrolledCourses = [];
      if (!user.enrolledCourses.includes("prod_course_2d")) {
        user.enrolledCourses.push("prod_course_2d");
      }
      console.log(`[AutoCAD 2D] Đã tự động kích hoạt khóa học cho học viên: ${user.name} (${user.email || user.phone})`);
    } else {
      const newUser = {
        id: "usr_" + Date.now(),
        name: order.customerName || "Học viên AutoCAD",
        email: order.customerEmail || "",
        phone: order.customerPhone || "",
        password: order.customerPhone ? order.customerPhone.slice(-6) : "123456",
        role: "Học viên",
        enrolledCourses: ["prod_course_2d"],
        createdAt: new Date().toISOString()
      };
      db.users.push(newUser);
      console.log(`[AutoCAD 2D] Tự động tạo tài khoản học viên: ${newUser.phone || newUser.name}`);
    }
  }
}

// Helper duyệt đơn hàng và tất cả các đơn tách cùng giỏ hàng (bundleOrderCode)
function approveOrderAndBundle(order, db) {
  completeOrderPaid(order, db);
  if (order.bundleOrderCode) {
    (db.orders || []).forEach(o => {
      if (o !== order && o.bundleOrderCode === order.bundleOrderCode && o.status !== "PAID") {
        completeOrderPaid(o, db);
      }
    });
  }
}

// ==========================================
// 1. API DÀNH CHO KHÁCH HÀNG (PUBLIC)
// ==========================================

// ==========================================
// API CLOUD FONT SERVER CHO FONTFIX / FONTSYNC (LỆNH CF)
// ==========================================
let cachedFontIndex = null;
function getFontIndex() {
  if (cachedFontIndex) return cachedFontIndex;
  const idxPath = path.join(__dirname, "data", "font-index.json");
  if (fs.existsSync(idxPath)) {
    try {
      cachedFontIndex = JSON.parse(fs.readFileSync(idxPath, "utf8"));
      return cachedFontIndex;
    } catch (e) {
      console.error("❌ Lỗi đọc font-index.json:", e.message);
    }
  }
  return {};
}

app.get("/api/fonts", (req, res) => {
  const fontIndex = getFontIndex();
  const rawName = String(req.query.name || "").trim();
  if (!rawName) {
    return res.json({ ok: true, totalKeys: Object.keys(fontIndex).length });
  }

  // Cắt bỏ đường dẫn Windows/POSIX nếu bản vẽ lưu full path (vd: C:\Program Files (x86)\TDT Solution 7.1\Vnromanc.shx)
  const cleanName = path.win32.basename(rawName.replace(/\//g, "\\")).trim();
  const keyExact = cleanName.toLowerCase();
  const keyBase = keyExact.replace(/\.(shx|ttf|ttc|otf)$/i, "");
  const altExact = keyExact.startsWith(".") ? keyExact.slice(1) : "." + keyExact;
  const altBase = keyBase.startsWith(".") ? keyBase.slice(1) : "." + keyBase;
  const relPath =
    fontIndex[keyExact] ||
    fontIndex[keyBase] ||
    fontIndex[altExact] ||
    fontIndex[altBase];

  if (!relPath) {
    return res.status(404).send("Font not found: " + cleanName);
  }

  const cdnUrl = "https://raw.githubusercontent.com/toduykhanh977-art/autocad-fonts-cloud/main/" +
    relPath.split("/").map(encodeURIComponent).join("/");
  return res.redirect(302, cdnUrl);
});

// Lấy mật khẩu mở khóa / link tải tài liệu miễn phí sau khi đếm ngược 30s trên Blog
function getDefaultLibraryPost() {
  return {
    id: "post_thu_vien_cad_1800",
    slug: "share-thu-vien-cad-kien-truc-noi-that-1800-block",
    tag: "Thư viện CAD",
    title: "Share Full Thư Viện CAD Kiến Trúc & Nội Thất Đầy Đủ (1.800+ Block Chuẩn Tỷ Lệ)",
    desc: "Tổng hợp bộ thư viện AutoCAD hơn 1.800 block thiết kế mặt bằng: bàn ghế sofa, giường tủ, thiết bị WC TOTO/INAX, thiết bị bếp, cửa đi và cây xanh xe cộ.",
    images: [
      "/images/blog/thu-vien-cad-noi-that.jpg",
      "/images/blog/thu-vien-cad-wc-bep.jpg",
      "/images/blog/thu-vien-cad-cay-xe.jpg"
    ],
    content: `<p>Bộ thư viện CAD chuẩn tỷ lệ giúp kiến trúc sư, kỹ sư và sinh viên rút ngắn tối đa thời gian dàn mặt bằng kiến trúc, nội thất và cảnh quan thay vì phải ngồi vẽ lại từng vật dụng từ đầu.</p>
<h2>1. Tổng quan bộ Thư Viện CAD (1.834 Block)</h2>
<p>File <strong>THU_VIEN_CAD.dwg</strong> (dung lượng ~19 MB, tương thích AutoCAD 2007 trở lên) được phân khu cực kỳ khoa học theo từng nhóm hạng mục, giúp bạn chỉ cần mở lên, copy (<code>Ctrl+C</code>) và dán (<code>Ctrl+V</code>) sang bản vẽ của mình:</p>
<ul>
  <li><strong>Nội thất Bàn Ghế &amp; Phòng Họp:</strong> Đầy đủ các mẫu sofa phòng khách, bàn ăn 4–8 ghế, bàn làm việc, cụm bàn phòng họp chung.</li>
  <li><strong>Giường Ngủ &amp; Tủ Quần Áo:</strong> Giường đơn, giường đôi (1600x2000, 1800x2000, 1900x1600), tab đầu giường, tủ âm tường.</li>
  <li><strong>Thiết Bị Vệ Sinh (WC):</strong> Rất nhiều mẫu bồn cầu, chậu rửa lavabo, bồn tắm nằm/đứng của các hãng phổ biến như <strong>TOTO, INAX, NIKKO</strong>.</li>
  <li><strong>Thiết Bị Bếp &amp; Cửa:</strong> Chậu rửa đôi, bếp nấu, máy hút mùi, tủ lạnh, cùng hệ thống block cửa đi 1–4 cánh, cửa sổ mặt bằng và mặt đứng.</li>
  <li><strong>Cây Xanh &amp; Xe Cộ Công Trình:</strong> Cây cảnh mặt bằng/mặt đứng, tiểu cảnh, ô tô con, xe tải và cả xe đổ bê tông phục vụ bản vẽ tổng mặt bằng thi công.</li>
</ul>
<h2>2. Hướng dẫn sử dụng thư viện hiệu quả</h2>
<ol>
  <li>Mở file <code>THU_VIEN_CAD.dwg</code> bằng AutoCAD (nếu thấy font chữ tiêu đề bị lỗi nhẹ do máy chưa có font VNI, bạn chỉ cần dùng các block hình vẽ bình thường hoặc chạy lệnh <code>CFIX</code>).</li>
  <li>Kiểm tra đơn vị bản vẽ đích (mm hoặc m) để Scale tỷ lệ block cho khớp trước khi đặt vào mặt bằng.</li>
  <li>Nên dùng lệnh <code>PU</code> (Purge) sau khi copy block sang file thiết kế chính để bản vẽ luôn nhẹ và sạch Layer.</li>
</ol>`,
    downloadUrl: "",
    unlockPass: "",
    downloadCount: 0,
    date: "01/12/2026",
    readTime: "4 phút đọc",
    isActive: true,
    createdAt: "2026-12-01T11:30:00.000Z"
  };
}

function ensureBlogPosts(db) {
  if (!Array.isArray(db.blogPosts)) db.blogPosts = [];
  if (!db.blogSeeded13) {
    if (!db.blogPosts.some(p => p.slug === "share-thu-vien-cad-kien-truc-noi-that-1800-block")) {
      db.blogPosts.unshift(getDefaultLibraryPost());
    }
    const seedPath = path.join(__dirname, "data", "default-blog-posts.json");
    if (fs.existsSync(seedPath)) {
      try {
        const seedPosts = JSON.parse(fs.readFileSync(seedPath, "utf8"));
        if (Array.isArray(seedPosts)) {
          for (const sp of seedPosts) {
            if (!db.blogPosts.some(p => p.slug === sp.slug)) {
              db.blogPosts.push(sp);
            }
          }
        }
      } catch (e) {
        console.error("Lỗi đọc default-blog-posts.json:", e.message);
      }
    }
    db.blogSeeded13 = true;
    writeDb(db);
  }
  if (!db.blogSeeded116) {
    const seedPath = path.join(__dirname, "data", "default-blog-posts.json");
    if (fs.existsSync(seedPath)) {
      try {
        const seedPosts = JSON.parse(fs.readFileSync(seedPath, "utf8"));
        const p116 = Array.isArray(seedPosts) ? seedPosts.find(p => p.slug === "tong-hop-116-lisp-autocad-mien-phi-by-to-duy-khanh") : null;
        if (p116 && !db.blogPosts.some(p => p.slug === p116.slug)) {
          db.blogPosts.unshift(p116);
        }
      } catch (e) {
        console.error("Lỗi seed bài 116 Lisp:", e.message);
      }
    }
    db.blogSeeded116 = true;
    writeDb(db);
  }
  if (!db.blogSeededThongKeBlock) {
    const seedPath = path.join(__dirname, "data", "default-blog-posts.json");
    if (fs.existsSync(seedPath)) {
      try {
        const seedPosts = JSON.parse(fs.readFileSync(seedPath, "utf8"));
        const pTkb = Array.isArray(seedPosts) ? seedPosts.find(p => p.slug === "thong-ke-block-autocad-nhanh-chinh-xac") : null;
        if (pTkb && !db.blogPosts.some(p => p.slug === pTkb.slug)) {
          db.blogPosts.unshift(pTkb);
        }
      } catch (e) {
        console.error("Lỗi seed bài ThongKeBlock:", e.message);
      }
    }
    db.blogSeededThongKeBlock = true;
    writeDb(db);
  }
  return db.blogPosts;
}

app.get("/api/public/geo", (req, res) => {
  const cfCountry = String(req.headers["cf-ipcountry"] || "").trim().toUpperCase();
  const acceptLang = String(req.headers["accept-language"] || "").toLowerCase();
  const isForeign = cfCountry
    ? (cfCountry !== "VN" && cfCountry !== "XX" && cfCountry !== "T1")
    : (acceptLang.length > 0 && !acceptLang.startsWith("vi"));
  res.json({ ok: true, country: cfCountry || "UNKNOWN", isForeign });
});

app.get("/api/public/blog-posts", (req, res) => {
  const db = readDb();
  const posts = ensureBlogPosts(db)
    .filter(p => p && p.isActive !== false)
    .map(p => ({
      id: p.id,
      slug: p.slug,
      tag: p.tag || "Kiến thức AutoCAD",
      title: p.title,
      desc: p.desc || "",
      images: Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []),
      hasDownloadLink: Boolean((p.downloadUrl || "").trim()),
      enableCountdown: Boolean(p.enableCountdown),
      downloadCount: Number(p.downloadCount) || 0,
      date: p.date || "01/12/2026",
      readTime: p.readTime || "4 phút đọc"
    }));
  res.json({ ok: true, posts });
});

app.get("/api/public/blog-post/:slug", (req, res) => {
  const db = readDb();
  const slug = String(req.params.slug || "").trim();
  const post = ensureBlogPosts(db).find(p => (p.slug === slug || p.id === slug) && p.isActive !== false);
  if (!post) return res.status(404).json({ error: "Không tìm thấy bài viết" });
  res.json({
    ok: true,
    post: {
      id: post.id,
      slug: post.slug,
      tag: post.tag || "Kiến thức AutoCAD",
      title: post.title,
      desc: post.desc || "",
      content: post.content || "",
      images: Array.isArray(post.images) ? post.images : (post.image ? [post.image] : []),
      hasDownloadLink: Boolean((post.downloadUrl || "").trim()),
      enableCountdown: Boolean(post.enableCountdown),
      ctaUrl: post.slug === "tong-hop-116-lisp-autocad-mien-phi-by-to-duy-khanh" ? (post.downloadUrl || "").trim() : "",
      downloadCount: Number(post.downloadCount) || 0,
      date: post.date || "01/12/2026",
      readTime: post.readTime || "4 phút đọc"
    }
  });
});

app.get("/api/public/blog-pass", (req, res) => {
  const db = readDb();
  const slug = String(req.query.slug || "").trim();
  const defaultPass = (db.paymentSettings && db.paymentSettings.freeDocPass) || "T8cK3wH9nQ5x";
  if (slug) {
    const post = ensureBlogPosts(db).find(p => p.slug === slug || p.id === slug);
    if (post) {
      const dl = (post.downloadUrl || "").trim();
      if (dl) {
        return res.json({ ok: true, mode: "download", downloadUrl: dl });
      }
      const postPass = (post.unlockPass || "").trim() || defaultPass;
      return res.json({ ok: true, mode: "password", pass: postPass });
    }
  }
  return res.json({ ok: true, mode: "password", pass: defaultPass });
});

// Tăng lượt tải / mở khóa tài liệu của bài viết Blog
app.post("/api/public/blog-download-hit", (req, res) => {
  const slug = String((req.body && req.body.slug) || "").trim();
  if (!slug) return res.json({ ok: true });
  const db = readDb();
  const posts = ensureBlogPosts(db);
  const post = posts.find(p => p.slug === slug || p.id === slug);
  if (post) {
    post.downloadCount = (Number(post.downloadCount) || 0) + 1;
    writeDb(db);
    return res.json({ ok: true, downloadCount: post.downloadCount });
  }
  return res.json({ ok: true });
});

// Ghi nhận lượt xem riêng cho từng Bài viết / LispCAD / Tài liệu (chỉ Admin xem được)
app.post("/api/public/track-item-view", (req, res) => {
  const { type, id } = req.body || {};
  const targetId = String(id || "").trim();
  if (!targetId) return res.json({ ok: true });
  const db = readDb();
  let updated = false;
  if (type === "blog") {
    const post = ensureBlogPosts(db).find(p => p.slug === targetId || p.id === targetId);
    if (post) {
      post.viewCount = (Number(post.viewCount) || 0) + 1;
      updated = true;
    }
  } else if (type === "product") {
    const prod = (db.products || []).find(p => p.id === targetId);
    if (prod) {
      prod.viewCount = (Number(prod.viewCount) || 0) + 1;
      updated = true;
    }
  } else if (type === "document") {
    const doc = (db.documents || []).find(d => d.id === targetId);
    if (doc) {
      doc.viewCount = (Number(doc.viewCount) || 0) + 1;
      updated = true;
    }
  }
  if (updated) writeDb(db);
  return res.json({ ok: true });
});

// Lấy thông tin cửa hàng & danh sách LispCAD đang bán
app.get("/api/public/store", (req, res) => {
  const db = readDb();
  const activeProducts = (db.products || []).filter(p => p.isActive);
  res.json({
    paymentSettings: {
      mode: db.paymentSettings.mode,
      bankName: db.paymentSettings.bankName,
      accountNumber: db.paymentSettings.accountNumber,
      accountHolder: db.paymentSettings.accountHolder,
      qrImageUrl: db.paymentSettings.qrImageUrl,
      transferSyntax: db.paymentSettings.transferSyntax,
      zaloLink: db.paymentSettings.zaloLink || "https://zalo.me/0329778016",
      facebookLink: db.paymentSettings.facebookLink || "https://www.facebook.com/",
      supportPhone: db.paymentSettings.supportPhone || "0329778016",
      note: db.paymentSettings.note,
      paypalEnabled: Boolean((process.env.PAYPAL_CLIENT_ID || db.paymentSettings.paypalClientId) && (process.env.PAYPAL_CLIENT_SECRET || db.paymentSettings.paypalClientSecret)),
      paypalMode: process.env.PAYPAL_MODE || db.paymentSettings.paypalMode || "live"
    },
    products: activeProducts,
    documents: db.documents || []
  });
});

// ==========================================
// HỆ THỐNG MÃ GIẢM GIÁ (COUPON / VOUCHER)
// ==========================================
function isCouponDead(c, nowMs = Date.now()) {
  if (!c) return true;
  if (c.expiresAt) {
    const expMs = new Date(c.expiresAt).getTime();
    if (!Number.isNaN(expMs) && nowMs > expMs) return true;
  }
  const maxUses = Number(c.maxUses) || 0;
  const usedCount = Number(c.usedCount) || 0;
  if (maxUses > 0 && usedCount >= maxUses) return true;
  return false;
}

function pruneCoupons(db) {
  if (!Array.isArray(db.coupons)) return false;
  const before = db.coupons.length;
  const nowMs = Date.now();
  db.coupons = db.coupons.filter(c => !isCouponDead(c, nowMs));
  return db.coupons.length !== before;
}

function evaluateCoupon(db, rawCode, originalAmount, cartItems = []) {
  if (pruneCoupons(db)) writeDb(db);
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return { valid: false, message: "Vui lòng nhập mã giảm giá!" };
  const coupon = (db.coupons || []).find(c => String(c.code || "").toUpperCase() === code);
  if (!coupon) return { valid: false, message: "Mã giảm giá không tồn tại!" };
  if (coupon.isActive === false) return { valid: false, message: "Mã giảm giá này đang tạm khóa!" };
  if (coupon.expiresAt) {
    const expMs = new Date(coupon.expiresAt).getTime();
    if (!Number.isNaN(expMs) && Date.now() > expMs) {
      return { valid: false, message: "Mã giảm giá này đã hết hạn sử dụng!" };
    }
  }
  const maxUses = Number(coupon.maxUses) || 0;
  const usedCount = Number(coupon.usedCount) || 0;
  if (maxUses > 0 && usedCount >= maxUses) {
    return { valid: false, message: "Mã giảm giá này đã hết lượt sử dụng!" };
  }

  const totalBase = Math.max(0, Number(originalAmount) || 0);
  let discountBase = totalBase;

  if (coupon.productId && String(coupon.productId).trim()) {
    const targetId = String(coupon.productId).trim();
    const itemsArr = Array.isArray(cartItems) ? cartItems : [];
    const matchedItem = itemsArr.find(it => String(it.id || "") === targetId);
    if (!matchedItem) {
      return {
        valid: false,
        message: `Mã giảm giá này chỉ áp dụng cho: ${coupon.productName || targetId}!`
      };
    }
    discountBase = Math.max(0, Number(matchedItem.price) || 0);
  }

  let discountAmount = 0;
  if (coupon.type === "percent") {
    const pct = Math.min(100, Math.max(0, Number(coupon.value) || 0));
    discountAmount = Math.round((discountBase * pct) / 100);
  } else {
    discountAmount = Math.min(discountBase, Math.max(0, Number(coupon.value) || 0));
  }
  const finalAmount = Math.max(0, totalBase - discountAmount);
  const label = coupon.type === "percent"
    ? `Giảm ${Number(coupon.value)}%`
    : `Giảm ${Number(coupon.value).toLocaleString()}đ`;
  return { valid: true, coupon, discountAmount, finalAmount, label };
}

app.post("/api/public/validate-coupon", (req, res) => {
  const { code, amount, items } = req.body;
  const db = readDb();
  const allAvailable = [...(db.products || []), ...(db.documents || [])];
  const resolvedItems = Array.isArray(items)
    ? items.map(it => {
        const found = allAvailable.find(p => String(p.id) === String(it.id));
        return {
          id: it.id,
          price: found ? (Number(found.price) || 0) : (Number(it.price) || 0)
        };
      })
    : [];
  const result = evaluateCoupon(db, code, amount, resolvedItems);
  if (!result.valid) {
    return res.status(400).json({ valid: false, message: result.message });
  }
  res.json({
    valid: true,
    code: result.coupon.code,
    label: result.label,
    discountAmount: result.discountAmount,
    finalAmount: result.finalAmount,
    message: `Áp dụng thành công (${result.label})!`
  });
});

// Khách chọn mua sản phẩm hoặc mua giỏ hàng -> Tạo đơn hàng
app.post("/api/public/create-order", (req, res) => {
  const { productId, cartItems, customerName, customerPhone, customerEmail, userId, deliveryMethod, couponCode } = req.body;
  const db = readDb();

  let orderItems = [];
  let totalAmount = 0;
  let orderTitle = "";
  const allAvailableItems = [...(db.products || []), ...(db.documents || [])];

  if (cartItems && Array.isArray(cartItems) && cartItems.length > 0) {
    // Thanh toán toàn bộ giỏ hàng
    orderItems = cartItems.map(item => {
      const prod = allAvailableItems.find(p => p.id === item.id) || item;
      return {
        id: prod.id,
        name: prod.name || prod.title,
        price: Number(prod.price) || 0,
        downloadUrl: prod.downloadUrl || (prod.files && prod.files[0] ? prod.files[0].url : ""),
        downloadType: prod.downloadType || (prod.files && prod.files[0] ? prod.files[0].type : "link")
      };
    });
    totalAmount = orderItems.reduce((sum, it) => sum + it.price, 0);
    orderTitle = orderItems.length === 1 ? orderItems[0].name : `Giỏ hàng (${orderItems.length} sản phẩm & tài liệu CAD)`;
  } else {
    // Mua lẻ 1 sản phẩm / tài liệu
    let product = allAvailableItems.find(p => p.id === productId);
    if (!product && (productId === "prod_course_2d" || productId === "course_2d")) {
      product = allAvailableItems.find(p => p.id === "prod_course_2d" || p.category === "Khóa học" || (p.name && p.name.includes("Khóa học")));
    }
    if (!product && (productId === "prod_course_2d" || productId === "course_2d")) {
      product = {
        id: "prod_course_2d",
        name: "Khóa học AutoCAD 2D Từ Cơ Bản Đến Nâng Cao",
        price: 299000
      };
    }
    if (!product) {
      return res.status(404).json({ error: "Không tìm thấy sản phẩm này" });
    }
    orderItems = [{
      id: product.id,
      name: product.name || product.title,
      price: Number(product.price) || 0,
      downloadUrl: product.downloadUrl || (product.files && product.files[0] ? product.files[0].url : ""),
      downloadType: product.downloadType || (product.files && product.files[0] ? product.files[0].type : "link")
    }];
    totalAmount = Number(product.price) || 0;
    orderTitle = product.name || product.title;
  }

  // Áp dụng mã giảm giá nếu khách có nhập
  let appliedCouponCode = "";
  let discountAmount = 0;
  let couponProductId = "";
  const originalTotal = totalAmount;
  if (couponCode && String(couponCode).trim()) {
    const check = evaluateCoupon(db, couponCode, totalAmount, orderItems);
    if (!check.valid) {
      return res.status(400).json({ error: check.message });
    }
    appliedCouponCode = check.coupon.code;
    discountAmount = check.discountAmount;
    totalAmount = check.finalAmount;
    couponProductId = check.coupon.productId ? String(check.coupon.productId) : "";
    check.coupon.usedCount = (Number(check.coupon.usedCount) || 0) + 1;
    pruneCoupons(db);
  }

  // Sinh mã đơn theo Tên khách (không dấu) + 4 số cuối SĐT (VD: TO DUY KHANH + 0329778016 => KHANH8016)
  const cleanNameParts = String(customerName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .trim()
    .split(/\s+/)
    .map(w => w.replace(/[^A-Z0-9]/g, ""))
    .filter(Boolean);
  const firstName = cleanNameParts.length > 0 ? cleanNameParts[cleanNameParts.length - 1] : "CAD";
  const digits = String(customerPhone || "").replace(/\D/g, "");
  const last4 = digits.length >= 4 ? digits.slice(-4) : String(Math.floor(1000 + Math.random() * 9000));
  const baseCode = `${firstName}${last4}`;

  const existingCodes = new Set((db.orders || []).map(o => String(o.orderCode || "").toUpperCase()));
  const nextOrderCode = () => {
    let candidate = baseCode;
    let suffix = 2;
    while (existingCodes.has(candidate)) {
      candidate = `${baseCode}${suffix}`;
      suffix++;
    }
    existingCodes.add(candidate);
    return candidate;
  };

  // Phân bổ giảm giá cho từng sản phẩm khi tách đơn
  const itemDiscounts = orderItems.map(() => 0);
  if (discountAmount > 0 && orderItems.length > 0) {
    if (couponProductId) {
      const targetIdx = orderItems.findIndex(it => String(it.id) === couponProductId);
      if (targetIdx >= 0) {
        itemDiscounts[targetIdx] = Math.min(Number(orderItems[targetIdx].price) || 0, discountAmount);
      }
    } else if (originalTotal > 0) {
      let remaining = discountAmount;
      orderItems.forEach((it, idx) => {
        if (idx === orderItems.length - 1) {
          itemDiscounts[idx] = Math.min(Number(it.price) || 0, remaining);
        } else {
          const share = Math.min(Number(it.price) || 0, Math.round((discountAmount * (Number(it.price) || 0)) / originalTotal));
          itemDiscounts[idx] = share;
          remaining -= share;
        }
      });
    }
  }

  const isMulti = orderItems.length > 1;
  const nowIso = new Date().toISOString();
  const createdOrders = orderItems.map((it, idx) => {
    const code = nextOrderCode();
    const itemPrice = Number(it.price) || 0;
    const itemDisc = itemDiscounts[idx] || 0;
    const itemFinal = Math.max(0, itemPrice - itemDisc);
    return {
      orderCode: code,
      productId: it.id,
      productName: it.name,
      items: [it],
      amount: isMulti ? itemFinal : totalAmount,
      discountAmount: isMulti ? itemDisc : discountAmount,
      couponCode: appliedCouponCode || null,
      userId: userId || null,
      customerName: customerName || "Khách hàng",
      customerPhone: customerPhone || "",
      customerEmail: customerEmail || "",
      deliveryMethod: deliveryMethod === "zalo" ? "zalo" : "download",
      status: "PENDING", // PENDING hoặc PAID
      createdAt: nowIso
    };
  });

  const mainOrder = createdOrders[0];
  if (isMulti) {
    createdOrders.forEach((o, idx) => {
      o.bundleOrderCode = mainOrder.orderCode;
      o.isBundleMain = idx === 0;
    });
  }

  // Nếu sau khi áp mã giảm giá tổng tiền = 0đ -> tự động duyệt PAID và mở file ngay lập tức!
  if (totalAmount <= 0) {
    createdOrders.forEach(o => completeOrderPaid(o, db));
    [...createdOrders].reverse().forEach(o => db.orders.unshift(o));
    writeDb(db);
    return res.json({
      success: true,
      isPaid: true,
      orderCode: mainOrder.orderCode,
      amount: 0,
      productName: orderTitle,
      splitOrderCodes: createdOrders.map(o => o.orderCode)
    });
  }

  [...createdOrders].reverse().forEach(o => db.orders.unshift(o));
  writeDb(db);

  // Tạo link mã VietQR Động chuẩn Napas (Tự động điền Số tiền + Nội dung chuyển khoản khi khách quét mã)
  let bankCode = (db.paymentSettings.bankName || "MB").trim();
  if (bankCode.toUpperCase().includes("MB")) bankCode = "MB";
  else if (bankCode.toUpperCase().includes("VIETCOM")) bankCode = "VCB";
  else if (bankCode.toUpperCase().includes("TECHCOM")) bankCode = "TCB";

  const accNumber = db.paymentSettings.accountNumber || "0329778016";
  const accName = encodeURIComponent(db.paymentSettings.accountHolder || "TO DUY KHANH");
  const transferContent = `${db.paymentSettings.transferSyntax || "LISPCAD"} ${mainOrder.orderCode}`;
  const encodedContent = encodeURIComponent(transferContent);

  // Chuẩn VietQR động của Napas
  let qrUrl = `https://img.vietqr.io/image/${bankCode}-${accNumber}-compact2.png?amount=${totalAmount}&addInfo=${encodedContent}&accountName=${accName}`;

  if (db.paymentSettings.qrType === "static" && db.paymentSettings.qrImageUrl) {
    qrUrl = db.paymentSettings.qrImageUrl;
  }

  res.json({
    success: true,
    orderCode: mainOrder.orderCode,
    amount: totalAmount,
    productName: orderTitle,
    splitOrderCodes: createdOrders.map(o => o.orderCode),
    qrUrl: qrUrl,
    bankName: db.paymentSettings.bankName || "MBBank",
    accountNumber: accNumber,
    accountHolder: db.paymentSettings.accountHolder || "TO DUY KHANH",
    transferContent: transferContent
  });
});

// Khách kiểm tra / gửi yêu cầu xác nhận
app.post("/api/public/confirm-payment", (req, res) => {
  const { orderCode } = req.body;
  const db = readDb();
  const order = db.orders.find(o => o.orderCode === orderCode);

  if (!order) {
    return res.status(404).json({ error: "Không tìm thấy mã đơn hàng" });
  }

  // Bảo vệ an toàn: Giữ trạng thái đang chờ, chỉ đổi sang PAID khi Webhook ngân hàng báo có tiền hoặc Admin duyệt
  if (order.status !== "PAID") {
    order.status = "PENDING_CONFIRMATION";
    if (order.bundleOrderCode) {
      db.orders.forEach(o => {
        if (o.bundleOrderCode === order.bundleOrderCode && o.status !== "PAID") {
          o.status = "PENDING_CONFIRMATION";
        }
      });
    }
    writeDb(db);
  }

  return res.json({
    success: true,
    status: order.status,
    isPaid: order.status === "PAID",
    message: order.status === "PAID" ? "Đã thanh toán thành công!" : "Đang chờ hệ thống ghi nhận giao dịch từ ngân hàng."
  });
});

// Webhook Ngân Hàng Tự Động (Hỗ trợ SePay, Casso, Bot thông báo biến động số dư)
app.post("/api/webhook/bank", (req, res) => {
  try {
    const { content, transferAmount, description } = req.body || {};
    const searchStr = (content || description || JSON.stringify(req.body) || "").toUpperCase();
    const db = readDb();
    
    // Tìm đơn hàng có mã trùng trong nội dung chuyển khoản
    const order = db.orders.find(o => searchStr.includes(o.orderCode.toUpperCase()));
    if (order) {
      approveOrderAndBundle(order, db);
      writeDb(db);
      console.log(`[Webhook] Tự động duyệt thành công đơn hàng: #${order.orderCode} - ${order.productName}`);
      return res.json({ success: true, message: `Đã duyệt đơn #${order.orderCode}` });
    }
    return res.json({ success: false, message: "Không tìm thấy mã đơn hàng phù hợp trong nội dung" });
  } catch (err) {
    console.error("Lỗi webhook:", err);
    return res.status(500).json({ error: "Lỗi xử lý webhook" });
  }
});

app.post("/api/public/paypal/create-order", async (req, res) => {
  try {
    const { orderCode, returnOrigin } = req.body || {};
    if (!orderCode) return res.status(400).json({ error: "Thiếu mã đơn hàng" });

    const db = readDb();
    const order = (db.orders || []).find(o => o.orderCode === orderCode);
    if (!order) return res.status(404).json({ error: "Không tìm thấy đơn hàng" });

    const clientId = (process.env.PAYPAL_CLIENT_ID || (db.paymentSettings && db.paymentSettings.paypalClientId) || "").trim();
    const clientSecret = (process.env.PAYPAL_CLIENT_SECRET || (db.paymentSettings && db.paymentSettings.paypalClientSecret) || "").trim();
    const ppMode = (process.env.PAYPAL_MODE || (db.paymentSettings && db.paymentSettings.paypalMode) || "live").trim().toLowerCase();
    if (!clientId || !clientSecret) {
      return res.status(400).json({ error: "Chủ shop chưa cấu hình PayPal Client ID / Secret trong trang Admin." });
    }

    const baseUrl = ppMode === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
    const relatedOrders = order.bundleOrderCode
      ? db.orders.filter(o => o.bundleOrderCode === order.bundleOrderCode)
      : [order];

    let totalUsd = 0;
    relatedOrders.forEach(o => {
      const prod = (db.products || []).find(p => p.id === o.productId);
      const doc = (db.documents || []).find(d => d.id === o.productId);
      const explicitUsd = (prod && Number(prod.priceUsd)) || (doc && Number(doc.priceUsd)) || 0;
      const vndAmt = Math.max(0, Number(o.amount) || 0);
      if (vndAmt === 0 && explicitUsd === 0) return;
      if (explicitUsd > 0) {
        const origVnd = (prod && Number(prod.price)) || (doc && Number(doc.price)) || vndAmt;
        const ratio = origVnd > 0 ? Math.min(1, vndAmt / origVnd) : 1;
        totalUsd += Math.max(0.5, Number((explicitUsd * ratio).toFixed(2)));
      } else {
        totalUsd += Math.max(1, Math.round(vndAmt / 25000));
      }
    });

    if (totalUsd <= 0) {
      return res.status(400).json({ error: "Đơn hàng 0đ không cần thanh toán PayPal." });
    }

    const authHeader = "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        "Authorization": authHeader,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(502).json({ error: "Lỗi xác thực PayPal API: " + (tokenData.error_description || tokenData.error || "Invalid credentials") });
    }

    const origin = (returnOrigin && /^https?:\/\//i.test(returnOrigin)) ? returnOrigin.replace(/\/+$/, "") : "https://tinhocclick.com";
    const ppRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: order.orderCode,
          description: String(order.productName || "TinHocClick LispCAD").slice(0, 120),
          amount: {
            currency_code: "USD",
            value: totalUsd.toFixed(2)
          }
        }],
        application_context: {
          brand_name: "TinHocClick",
          landing_page: "BILLING",
          user_action: "PAY_NOW",
          return_url: `${origin}/?paypal_return=1&orderCode=${encodeURIComponent(order.orderCode)}`,
          cancel_url: `${origin}/?paypal_cancel=1&orderCode=${encodeURIComponent(order.orderCode)}`
        }
      })
    });
    const ppData = await ppRes.json();
    if (!ppRes.ok || !ppData.id) {
      return res.status(502).json({ error: "Không tạo được đơn PayPal: " + (ppData.message || JSON.stringify(ppData)) });
    }

    const approveLink = Array.isArray(ppData.links) ? ppData.links.find(l => l.rel === "approve") : null;
    order.paypalOrderId = ppData.id;
    order.amountUsd = Number(totalUsd.toFixed(2));
    writeDb(db);

    res.json({
      ok: true,
      paypalOrderId: ppData.id,
      approveUrl: approveLink ? approveLink.href : "",
      totalUsd: Number(totalUsd.toFixed(2))
    });
  } catch (err) {
    res.status(500).json({ error: "Lỗi máy chủ PayPal: " + err.message });
  }
});

app.post("/api/public/paypal/capture-order", async (req, res) => {
  try {
    const { orderCode, token } = req.body || {};
    if (!orderCode) return res.status(400).json({ error: "Thiếu mã đơn hàng" });

    const db = readDb();
    const order = (db.orders || []).find(o => o.orderCode === orderCode);
    if (!order) return res.status(404).json({ error: "Không tìm thấy đơn hàng" });
    if (order.status === "PAID") {
      return res.json({ ok: true, status: "PAID", orderCode: order.orderCode });
    }

    const ppOrderId = String(token || order.paypalOrderId || "").trim();
    if (!ppOrderId) return res.status(400).json({ error: "Thiếu mã giao dịch PayPal" });

    const clientId = (process.env.PAYPAL_CLIENT_ID || (db.paymentSettings && db.paymentSettings.paypalClientId) || "").trim();
    const clientSecret = (process.env.PAYPAL_CLIENT_SECRET || (db.paymentSettings && db.paymentSettings.paypalClientSecret) || "").trim();
    const ppMode = (process.env.PAYPAL_MODE || (db.paymentSettings && db.paymentSettings.paypalMode) || "live").trim().toLowerCase();
    if (!clientId || !clientSecret) {
      return res.status(400).json({ error: "Thiếu cấu hình PayPal trên máy chủ" });
    }

    const baseUrl = ppMode === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
    const authHeader = "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        "Authorization": authHeader,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(502).json({ error: "Lỗi xác thực PayPal API" });
    }

    const capRes = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(ppOrderId)}/capture`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${tokenData.access_token}`,
        "Content-Type": "application/json"
      }
    });
    const capData = await capRes.json();
    if (!capRes.ok && capData.name !== "UNPROCESSABLE_ENTITY") {
      return res.status(502).json({ error: "Xác nhận thanh toán PayPal thất bại: " + (capData.message || "Error") });
    }

    let isCompleted = capData.status === "COMPLETED";
    if (!isCompleted && capData.details && capData.details.some(d => d.issue === "ORDER_ALREADY_CAPTURED")) {
      const checkRes = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(ppOrderId)}`, {
        headers: { "Authorization": `Bearer ${tokenData.access_token}` }
      });
      const checkData = await checkRes.json();
      isCompleted = checkData.status === "COMPLETED";
    }

    if (!isCompleted) {
      return res.status(400).json({ error: "Giao dịch PayPal chưa hoàn tất (" + (capData.status || "PENDING") + ")" });
    }

    order.paymentGateway = "paypal";
    order.paypalOrderId = ppOrderId;
    approveOrderAndBundle(order, db);
    writeDb(db);

    res.json({ ok: true, status: "PAID", orderCode: order.orderCode });
  } catch (err) {
    res.status(500).json({ error: "Lỗi xác nhận PayPal: " + err.message });
  }
});

// Khách kiểm tra trạng thái đơn hàng
app.get("/api/public/check-order/:orderCode", (req, res) => {
  const { orderCode } = req.params;
  const db = readDb();
  const order = db.orders.find(o => o.orderCode === orderCode);

  if (!order) {
    return res.status(404).json({ error: "Không tìm thấy đơn hàng" });
  }

  const isPaid = order.status === "PAID";
  let requireLicense = false;
  const allItems = [...(db.products || []), ...(db.documents || [])];
  if (order.items && Array.isArray(order.items) && order.items.length > 0) {
    requireLicense = order.items.some(it => {
      const dbIt = allItems.find(x => x.id === it.id);
      return dbIt && dbIt.requireLicense === true;
    });
  } else {
    const prod = allItems.find(x => x.id === order.productId);
    requireLicense = !!(prod && prod.requireLicense === true);
  }

  if (isPaid) {
    const hasCourse = (order.items && order.items.some(it => it.id === "prod_course_2d")) || order.productId === "prod_course_2d";
    if (hasCourse && !req.session.user) {
      const user = (db.users || []).find(u => (order.userId && u.id === order.userId) || (order.customerPhone && u.phone === order.customerPhone) || (order.customerEmail && u.email === order.customerEmail));
      if (user) {
        req.session.user = { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role, enrolledCourses: user.enrolledCourses };
      }
    }
  }

  const reqLang = String(req.query.lang || "").trim().toLowerCase();
  const preferEn = (reqLang && reqLang !== "vi") || order.paymentGateway === "paypal";

  const getFilesForOrder = (o) => {
    if (o.status !== "PAID") return [];
    const prod = allItems.find(p => p.id === o.productId);
    if (prod && Array.isArray(prod.files) && prod.files.length > 0) {
      return prod.files.map((f, idx) => ({
        name: f.name || `File ${idx + 1}`,
        url: `/download/${o.orderCode}?fileIndex=${idx}`
      }));
    }
    const hasEn = Boolean(prod && prod.downloadUrlEn && String(prod.downloadUrlEn).trim());
    const baseName = (prod && (prod.name || prod.title)) || o.productName || "Tải file";
    if (hasEn) {
      const orderPreferEn = (reqLang && reqLang !== "vi") || o.paymentGateway === "paypal";
      const viItem = { name: `${baseName} (Tiếng Việt)`, url: `/download/${o.orderCode}?lang=vi`, lang: "vi" };
      const enItem = { name: `${baseName} (English)`, url: `/download/${o.orderCode}?lang=en`, lang: "en" };
      return orderPreferEn ? [enItem, viItem] : [viItem, enItem];
    }
    if (prod) {
      return [{ name: baseName, url: `/download/${o.orderCode}` }];
    }
    return [{ name: o.productName || "Tải file", url: `/download/${o.orderCode}` }];
  };

  const downloadFiles = getFilesForOrder(order);
  const mainProd = allItems.find(p => p.id === order.productId);
  const mainHasEn = Boolean(mainProd && mainProd.downloadUrlEn && String(mainProd.downloadUrlEn).trim());
  const mainDownloadUrl = isPaid
    ? (mainHasEn ? `/download/${order.orderCode}?lang=${preferEn ? "en" : "vi"}` : `/download/${order.orderCode}`)
    : null;

  let bundleOrders = [];
  if (order.bundleOrderCode) {
    bundleOrders = (db.orders || [])
      .filter(o => o.bundleOrderCode === order.bundleOrderCode)
      .map(o => {
        const prod = allItems.find(x => x.id === o.productId);
        const itemHasEn = Boolean(prod && prod.downloadUrlEn && String(prod.downloadUrlEn).trim());
        const itemPreferEn = (reqLang && reqLang !== "vi") || o.paymentGateway === "paypal";
        return {
          orderCode: o.orderCode,
          productName: o.productName,
          amount: o.amount,
          isPaid: o.status === "PAID",
          requireLicense: !!(prod && prod.requireLicense === true),
          hasEnglishVersion: itemHasEn,
          preferEnglish: itemHasEn && itemPreferEn,
          downloadUrl: o.status === "PAID"
            ? (itemHasEn ? `/download/${o.orderCode}?lang=${itemPreferEn ? "en" : "vi"}` : `/download/${o.orderCode}`)
            : null,
          downloadFiles: getFilesForOrder(o)
        };
      });
  }

  res.json({
    orderCode: order.orderCode,
    status: order.status,
    isPaid: isPaid,
    productName: order.productName,
    amount: order.amount,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    deliveryMethod: order.deliveryMethod || "download",
    requireLicense: requireLicense,
    hasEnglishVersion: mainHasEn,
    preferEnglish: mainHasEn && preferEn,
    downloadUrl: mainDownloadUrl,
    downloadFiles,
    bundleOrders: bundleOrders.length > 1 ? bundleOrders : [],
    adminZalo: (db.paymentSettings && db.paymentSettings.zaloLink) || "https://zalo.me/0329778016"
  });
});

// Tra cứu lại các đơn hàng đã thanh toán theo Số điện thoại
app.post("/api/public/lookup-orders", (req, res) => {
  const rawPhone = String(req.body.phone || "").replace(/\D/g, "");
  if (rawPhone.length < 8) {
    return res.status(400).json({ error: "Vui lòng nhập số điện thoại hợp lệ (ít nhất 8 chữ số)!" });
  }
  const db = readDb();
  const matched = (db.orders || [])
    .filter(o => o.status === "PAID" && String(o.customerPhone || "").replace(/\D/g, "") === rawPhone)
    .map(o => ({
      orderCode: o.orderCode,
      productName: o.productName,
      amount: o.amount,
      paidAt: o.paidAt || o.createdAt,
      downloadUrl: `/download/${o.orderCode}`,
      successUrl: `/success.html?orderCode=${encodeURIComponent(o.orderCode)}`
    }));
  res.json({ success: true, orders: matched });
});

// Khách yêu cầu Shop gửi link qua Zalo (chỉ kích hoạt thông báo khi khách bấm)
app.post("/api/public/request-zalo", (req, res) => {
  const { orderCode } = req.body;
  if (!orderCode) return res.status(400).json({ error: "Thiếu mã đơn hàng" });
  const db = readDb();
  const order = (db.orders || []).find(o => o.orderCode === orderCode);
  if (!order) return res.status(404).json({ error: "Không tìm thấy đơn hàng" });

  order.deliveryMethod = "zalo";
  order.zaloRequested = true;
  order.zaloSent = false;
  order.zaloRequestedAt = new Date().toISOString();
  writeDb(db);
  res.json({ success: true });
});

// Tải file an toàn: Bắt buộc đơn hàng phải là PAID
app.get("/download/:orderCode", (req, res) => {
  const { orderCode } = req.params;
  const db = readDb();
  const order = db.orders.find(o => o.orderCode === orderCode);

  if (!order || order.status !== "PAID") {
    return res.status(403).send("Đơn hàng chưa thanh toán thành công hoặc không hợp lệ.");
  }

  const allAvailableItems = [...(db.products || []), ...(db.documents || [])];
  const product = allAvailableItems.find(p => p.id === order.productId);
  if (!product) {
    return res.status(404).send("Sản phẩm không tồn tại.");
  }

  // Tăng lượt tải của sản phẩm hoặc các món trong đơn hàng
  product.downloadCount = (Number(product.downloadCount) || 0) + 1;
  if (order.items && Array.isArray(order.items)) {
    order.items.forEach(it => {
      const dbIt = allAvailableItems.find(p => p.id === it.id);
      if (dbIt && dbIt !== product) {
        dbIt.downloadCount = (Number(dbIt.downloadCount) || 0) + 1;
      }
    });
  }
  writeDb(db);
  // Chỉ gửi email khi thanh toán thành công (tắt thông báo mỗi lần khách tải file để tránh spam Gmail)

  // Lấy link tải từ fileIndex (nếu có nhiều file như PDF + RAR), hỗ trợ chọn bản Tiếng Anh (?lang=en) hoặc Tiếng Việt (?lang=vi)
  const fileIndex = req.query.fileIndex !== undefined ? parseInt(req.query.fileIndex) : 0;
  const reqLang = String(req.query.lang || "").trim().toLowerCase();
  const hasEn = Boolean(product.downloadUrlEn && String(product.downloadUrlEn).trim());
  const useEn = req.query.fileIndex === undefined && hasEn && (
    reqLang === "en" || (reqLang !== "vi" && order.paymentGateway === "paypal")
  );

  const chosenFile = (product.files && product.files.length > 0)
    ? (product.files[fileIndex] || product.files[0])
    : null;
  const dlUrl = chosenFile && chosenFile.url
    ? chosenFile.url
    : (useEn ? product.downloadUrlEn : (product.downloadUrl || ""));
  const dlType = chosenFile && chosenFile.type
    ? chosenFile.type
    : (useEn ? (product.downloadTypeEn || "local") : (product.downloadType || "link"));

  // Nếu là link ngoài (Google Drive, OneDrive, v.v.)
  if (dlType === "link" && dlUrl) {
    let targetUrl = dlUrl.trim();
    // Tự động chuyển link Google Drive /view thành link tải trực tiếp (Direct Download)
    const driveMatch = targetUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
      targetUrl = `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
    }
    return res.redirect(targetUrl);
  }

  // Nếu là file upload hoặc file cục bộ
  let filePath = "";
  if (dlUrl && dlUrl.startsWith("/uploads/")) {
    filePath = path.join(UPLOAD_DIR, path.basename(dlUrl));
  } else if (dlUrl) {
    filePath = path.join(__dirname, "files", path.basename(dlUrl));
  }

  if (fs.existsSync(filePath)) {
    const ext = path.extname(filePath) || ".lsp";
    const safeFilename = `${(product.name || "LispCAD").replace(/[^a-zA-Z0-9_\-\.]/g, "_")}${useEn ? "_EN" : ""}${ext}`;
    res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    return fs.createReadStream(filePath).pipe(res);
  } else {
    return res.status(404).send("File LispCAD chưa được đính kèm trên hệ thống.");
  }
});

// API ghi nhận lượt tải cho sản phẩm / tài liệu (khi khách bấm tải file)
app.post("/api/public/track-download", (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: "Thiếu ID" });
  const db = readDb();
  const allAvailableItems = [...(db.products || []), ...(db.documents || [])];
  const item = allAvailableItems.find(x => x.id === id);
  if (item) {
    item.downloadCount = (Number(item.downloadCount) || 0) + 1;
    writeDb(db);
    return res.json({ success: true, downloadCount: item.downloadCount });
  }
  res.status(404).json({ error: "Không tìm thấy" });
});

// ==========================================
// 2. API DÀNH CHO ADMIN QUẢN TRỊ
// ==========================================

// Đăng nhập Admin
app.post("/api/admin/login", (req, res) => {
  const { password } = req.body;
  const db = readDb();

  if (password === db.adminPassword) {
    const token = "auth_" + db.adminPassword;
    res.cookie("admin_auth", token, { httpOnly: true, maxAge: 30 * 24 * 3600 * 1000 });
    return res.json({ success: true, token });
  }
  return res.status(401).json({ error: "Mật khẩu Admin không chính xác" });
});

// Đăng xuất
app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("admin_auth");
  res.json({ success: true });
});

// ==========================================
// THỐNG KÊ LƯỢT TRUY CẬP THEO NGÀY (UTC+7)
// ==========================================
const dailyVisitorSet = new Set();
let lastVisitorResetDay = "";

function getVnDateKey(offsetDays = 0) {
  const now = new Date(Date.now() + 7 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return now.toISOString().slice(0, 10);
}

app.post("/api/public/track-visit", (req, res) => {
  try {
    const todayKey = getVnDateKey(0);
    if (lastVisitorResetDay !== todayKey) {
      dailyVisitorSet.clear();
      lastVisitorResetDay = todayKey;
    }

    const fwd = req.headers["x-forwarded-for"];
    const clientIp = (typeof fwd === "string" ? fwd.split(",")[0].trim() : "") || req.ip || "unknown";
    const visitorKey = `${todayKey}|${clientIp}`;
    const isNewVisitor = !dailyVisitorSet.has(visitorKey);
    if (isNewVisitor && dailyVisitorSet.size < 10000) {
      dailyVisitorSet.add(visitorKey);
    }

    const db = readDb();
    if (!db.visitStats || typeof db.visitStats !== "object") {
      db.visitStats = { totalViews: 0, daily: {} };
    }
    if (!db.visitStats.daily || typeof db.visitStats.daily !== "object") {
      db.visitStats.daily = {};
    }
    if (!db.visitStats.daily[todayKey]) {
      db.visitStats.daily[todayKey] = { views: 0, unique: 0 };
    }

    db.visitStats.totalViews = (Number(db.visitStats.totalViews) || 0) + 1;
    db.visitStats.daily[todayKey].views = (Number(db.visitStats.daily[todayKey].views) || 0) + 1;
    if (isNewVisitor) {
      db.visitStats.daily[todayKey].unique = (Number(db.visitStats.daily[todayKey].unique) || 0) + 1;
    }

    // Giữ tối đa 60 ngày gần nhất
    const keys = Object.keys(db.visitStats.daily).sort();
    if (keys.length > 60) {
      keys.slice(0, keys.length - 60).forEach(k => delete db.visitStats.daily[k]);
    }

    writeDb(db);
    res.json({
      success: true,
      today: db.visitStats.daily[todayKey],
      totalViews: db.visitStats.totalViews
    });
  } catch (e) {
    res.json({ success: false });
  }
});

// Lấy toàn bộ dữ liệu quản trị
app.get("/api/admin/data", requireAdmin, (req, res) => {
  const db = readDb();
  if (pruneCoupons(db)) writeDb(db);
  res.json({
    paymentSettings: db.paymentSettings,
    emailSettings: getEmailConfig(db),
    products: db.products || [],
    documents: db.documents || [],
    orders: db.orders || [],
    lessons: db.lessons || [],
    users: db.users || [],
    coupons: db.coupons || [],
    blogPosts: ensureBlogPosts(db),
    freeDocPass: (db.paymentSettings && db.paymentSettings.freeDocPass) || "T8cK3wH9nQ5x",
    visitStats: db.visitStats || { totalViews: 0, daily: {} },
    todayKey: getVnDateKey(0),
    yesterdayKey: getVnDateKey(-1)
  });
});

// Lấy danh sách đơn hàng đã thanh toán đang chờ gửi Zalo (để App Admin báo chuông)
app.get("/api/admin/zalo-alerts", requireAdmin, (req, res) => {
  const db = readDb();
  const alerts = (db.orders || [])
    .filter(o => o.status === "PAID" && (o.deliveryMethod === "zalo" || o.zaloRequested === true) && !o.zaloSent)
    .map(o => ({
      orderCode: o.orderCode,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      productName: o.productName,
      amount: o.amount,
      zaloRequestedAt: o.zaloRequestedAt || o.createdAt
    }));
  res.json({ success: true, alerts });
});

// Đánh dấu đã gửi link qua Zalo cho khách
app.post("/api/admin/order/mark-zalo-sent", requireAdmin, (req, res) => {
  const { orderCode } = req.body;
  const db = readDb();
  const order = (db.orders || []).find(o => o.orderCode === orderCode);
  if (!order) return res.status(404).json({ error: "Không tìm thấy đơn" });
  order.zaloSent = true;
  order.zaloSentAt = new Date().toISOString();
  writeDb(db);
  res.json({ success: true });
});

// Tạo / Cập nhật Mã Giảm Giá
app.post("/api/admin/coupon", requireAdmin, (req, res) => {
  const { code, type, value, maxUses, note, productId, productName, durationValue, durationUnit } = req.body;
  const cleanCode = String(code || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleanCode) return res.status(400).json({ error: "Vui lòng nhập mã giảm giá!" });

  const db = readDb();
  if (!db.coupons) db.coupons = [];
  let coupon = db.coupons.find(c => c.code === cleanCode);
  if (!coupon) {
    coupon = {
      code: cleanCode,
      usedCount: 0,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    db.coupons.unshift(coupon);
  }
  coupon.type = type === "fixed" ? "fixed" : "percent";
  coupon.value = Math.max(0, Number(value) || 0);
  coupon.maxUses = Math.max(0, parseInt(maxUses) || 0);
  coupon.note = note || "";
  coupon.productId = productId ? String(productId).trim() : "";
  coupon.productName = productName ? String(productName).trim() : "";

  const durVal = Number(durationValue) || 0;
  if (durVal > 0) {
    const unit = durationUnit === "days" ? "days" : "hours";
    const ms = unit === "days" ? durVal * 86400000 : durVal * 3600000;
    coupon.expiresAt = new Date(Date.now() + ms).toISOString();
    coupon.durationLabel = `${durVal} ${unit === "days" ? "ngày" : "giờ"}`;
  } else {
    coupon.expiresAt = null;
    coupon.durationLabel = "Vĩnh viễn";
  }

  writeDb(db);
  res.json({ success: true, coupon });
});

// Bật / Tắt Mã Giảm Giá
app.post("/api/admin/coupon/:code/toggle", requireAdmin, (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  const db = readDb();
  const coupon = (db.coupons || []).find(c => c.code === code);
  if (!coupon) return res.status(404).json({ error: "Không tìm thấy mã" });
  coupon.isActive = coupon.isActive === false ? true : false;
  writeDb(db);
  res.json({ success: true, isActive: coupon.isActive });
});

// Xóa Mã Giảm Giá
app.delete("/api/admin/coupon/:code", requireAdmin, (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  const db = readDb();
  db.coupons = (db.coupons || []).filter(c => c.code !== code);
  writeDb(db);
  res.json({ success: true });
});

// Cập nhật cấu hình Email thông báo Gmail
app.post("/api/admin/email-settings", requireAdmin, (req, res) => {
  const db = readDb();
  const { enabled, notifyEmail, smtpUser, smtpAppPassword, webhookEmailUrl, notifyOnPaid, notifyOnDownload } = req.body;
  if (!db.emailSettings) db.emailSettings = {};

  db.emailSettings.enabled = enabled !== false && enabled !== "false";
  db.emailSettings.notifyEmail = (notifyEmail || "khanhksxd30@gmail.com").trim();
  db.emailSettings.smtpUser = (smtpUser || db.emailSettings.notifyEmail).trim();
  if (webhookEmailUrl !== undefined) {
    db.emailSettings.webhookEmailUrl = String(webhookEmailUrl).trim();
  }
  if (smtpAppPassword !== undefined && smtpAppPassword !== "") {
    db.emailSettings.smtpAppPassword = String(smtpAppPassword).replace(/\s+/g, "");
  }
  db.emailSettings.notifyOnPaid = notifyOnPaid !== false && notifyOnPaid !== "false";
  db.emailSettings.notifyOnDownload = notifyOnDownload !== false && notifyOnDownload !== "false";

  writeDb(db);
  res.json({ success: true, emailSettings: getEmailConfig(db) });
});

// Gửi Email Test thử nghiệm từ Admin
app.post("/api/admin/email-test", requireAdmin, async (req, res) => {
  const db = readDb();
  const cfg = getEmailConfig(db);
  if (!cfg.webhookEmailUrl && !cfg.smtpAppPassword) {
    return res.status(400).json({
      success: false,
      error: "Chưa dán Link Google Apps Script (hoặc Mật khẩu ứng dụng Gmail). Vui lòng nhập và bấm Lưu cấu hình trước khi test!"
    });
  }
  const result = await sendAdminNotificationEmail(db, {
    subject: "[Kiểm Tra Kết Nối] Hệ thống thông báo đơn hàng & lượt tải đã hoạt động!",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #cbd5e1; border-radius: 8px; max-width: 560px;">
        <h2 style="color: #0284c7; margin-top: 0;">✅ Kết nối Gmail thành công!</h2>
        <p>Từ bây giờ, mỗi khi có khách hàng:</p>
        <ul>
          <li><strong>Chuyển tiền thành công</strong> (tự động hoặc duyệt tay)</li>
          <li><strong>Bấm tải file đã mua</strong> về máy</li>
        </ul>
        <p>Hệ thống sẽ tự động gửi thông báo kèm <strong>tên chính xác sản phẩm / File CAD / Tài liệu</strong> về địa chỉ <strong>${cfg.notifyEmail}</strong>.</p>
        <p style="color: #64748b; font-size: 12px;">Thời gian test: ${formatVietnamTime()}</p>
      </div>
    `
  });
  if (result.sent) {
    return res.json({ success: true, message: `Đã gửi email test thành công tới ${cfg.notifyEmail}!` });
  }
  return res.status(500).json({ success: false, error: `Không gửi được email: ${result.reason}` });
});

// Cập nhật cấu hình thanh toán & Upload ảnh QR
app.post("/api/admin/payment", requireAdmin, upload.single("qrImage"), (req, res) => {
  const db = readDb();
  const { mode, bankName, accountNumber, accountHolder, transferSyntax, zaloLink, facebookLink, supportPhone, note, paypalClientId, paypalClientSecret, paypalMode } = req.body;

  db.paymentSettings.mode = mode || db.paymentSettings.mode || "auto_confirm";
  db.paymentSettings.bankName = bankName || db.paymentSettings.bankName;
  db.paymentSettings.accountNumber = accountNumber || db.paymentSettings.accountNumber;
  db.paymentSettings.accountHolder = accountHolder || db.paymentSettings.accountHolder;
  db.paymentSettings.transferSyntax = transferSyntax || db.paymentSettings.transferSyntax;
  db.paymentSettings.zaloLink = zaloLink || db.paymentSettings.zaloLink || "https://zalo.me/0329778016";
  db.paymentSettings.facebookLink = facebookLink || db.paymentSettings.facebookLink || "https://www.facebook.com/";
  db.paymentSettings.supportPhone = supportPhone || db.paymentSettings.supportPhone || "0329778016";
  db.paymentSettings.note = note || db.paymentSettings.note;
  if (paypalClientId !== undefined) db.paymentSettings.paypalClientId = String(paypalClientId).trim();
  if (paypalClientSecret && String(paypalClientSecret).trim()) db.paymentSettings.paypalClientSecret = String(paypalClientSecret).trim();
  if (paypalMode) db.paymentSettings.paypalMode = paypalMode === "sandbox" ? "sandbox" : "live";

  // Nếu có upload ảnh QR mới
  if (req.file) {
    db.paymentSettings.qrImageUrl = `/uploads/${req.file.filename}`;
    persistFileToMongo(req.file);
  }

  writeDb(db);
  res.json({ success: true, paymentSettings: db.paymentSettings });
});

// Đổi mật khẩu Admin
app.post("/api/admin/password", requireAdmin, (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: "Mật khẩu mới phải có ít nhất 4 ký tự" });
  }
  const db = readDb();
  db.adminPassword = newPassword;
  writeDb(db);

  const token = "auth_" + newPassword;
  res.cookie("admin_auth", token, { httpOnly: true, maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ success: true, message: "Đã đổi mật khẩu thành công!" });
});

// Thêm / Cập nhật sản phẩm LispCAD (hỗ trợ file Lisp VN + EN và nhiều ảnh minh họa/GIF)
app.post("/api/admin/product", requireAdmin, upload.fields([
  { name: "lispFile", maxCount: 1 },
  { name: "lispFileEn", maxCount: 1 },
  { name: "imageFile", maxCount: 20 },
  { name: "imageFiles", maxCount: 20 },
  { name: "prodImages", maxCount: 20 }
]), (req, res) => {
  const db = readDb();
  const { id, name, category, price, oldPrice, priceUsd, oldPriceUsd, description, commands, instructions, videoUrl, downloadType, downloadUrl, downloadTypeEn, downloadUrlEn, clearDownloadEn, isActive, imageUrl, existingImages } = req.body;

  let product = db.products.find(p => p.id === id);

  if (!product) {
    product = {
      id: id || ("prod_" + Date.now()),
      createdAt: new Date().toISOString()
    };
    db.products.unshift(product);
  }

  product.name = name || "LispCAD Mới";
  product.category = category || "Vẽ nhanh";
  product.price = Number(price) || 0;
  product.oldPrice = Number(oldPrice) || 0;
  product.priceUsd = Number(priceUsd) || 0;
  product.oldPriceUsd = Number(oldPriceUsd) || 0;
  product.description = description || "";
  product.commands = commands || "";
  product.instructions = instructions || "";
  product.videoUrl = videoUrl || "";
  product.downloadType = downloadType || "local";
  product.requireLicense = (req.body.requireLicense === "true" || req.body.requireLicense === true);
  product.isActive = isActive === "true" || isActive === true;
  if (req.body.downloadCount !== undefined && req.body.downloadCount !== "") {
    product.downloadCount = parseInt(req.body.downloadCount) || 0;
  } else if (product.downloadCount === undefined) {
    product.downloadCount = 0;
  }

  // Xử lý ảnh minh họa / GIF (Hỗ trợ nhiều ảnh + giữ ảnh cũ)
  let parsedExistingImages = [];
  try {
    if (existingImages) parsedExistingImages = JSON.parse(existingImages);
  } catch (e) {
    parsedExistingImages = [];
  }
  if (!Array.isArray(parsedExistingImages)) parsedExistingImages = [];

  const newUploadedImages = [];
  const imageFieldNames = ['imageFile', 'imageFiles', 'prodImages'];
  imageFieldNames.forEach(field => {
    if (req.files && req.files[field]) {
      const fls = Array.isArray(req.files[field]) ? req.files[field] : [req.files[field]];
      fls.forEach(f => {
        newUploadedImages.push(`/uploads/${f.filename}`);
        persistFileToMongo(f);
      });
    }
  });

  const combinedImages = [...parsedExistingImages, ...newUploadedImages];
  const manualImageUrl = (imageUrl || "").trim();
  if (manualImageUrl && !combinedImages.includes(manualImageUrl)) {
    combinedImages.push(manualImageUrl);
  }

  // Cập nhật danh sách ảnh images và ảnh đại diện chính imageUrl
  if (combinedImages.length > 0) {
    product.images = combinedImages;
    product.imageUrl = combinedImages[0];
  } else if (imageUrl !== undefined) {
    product.imageUrl = manualImageUrl;
    product.images = manualImageUrl ? [manualImageUrl] : [];
  } else if (!product.images) {
    product.images = product.imageUrl ? [product.imageUrl] : [];
  }

  // Xử lý file tải về cho khách hàng (Bản Tiếng Việt - mặc định)
  if (downloadType === "link") {
    product.downloadUrl = downloadUrl || "";
  } else if (req.files && req.files['lispFile'] && req.files['lispFile'][0]) {
    const lspFile = req.files['lispFile'][0];
    product.downloadUrl = `/uploads/${lspFile.filename}`;
    persistFileToMongo(lspFile);
  } else if (!product.downloadUrl) {
    product.downloadUrl = "/files/AutoCAD_Pro_Toolbox.lsp";
  }

  // Xử lý file tải về phiên bản Tiếng Anh (International - tùy chọn)
  if (clearDownloadEn === "true" || clearDownloadEn === true) {
    product.downloadTypeEn = "local";
    product.downloadUrlEn = "";
  } else if (downloadTypeEn === "link") {
    product.downloadTypeEn = "link";
    product.downloadUrlEn = (downloadUrlEn || "").trim();
  } else {
    product.downloadTypeEn = "local";
    if (req.files && req.files['lispFileEn'] && req.files['lispFileEn'][0]) {
      const lspFileEn = req.files['lispFileEn'][0];
      product.downloadUrlEn = `/uploads/${lspFileEn.filename}`;
      persistFileToMongo(lspFileEn);
    }
  }

  writeDb(db);
  res.json({ success: true, product });
});

// Xóa sản phẩm
app.delete("/api/admin/product/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  db.products = db.products.filter(p => p.id !== id);
  writeDb(db);
  res.json({ success: true });
});

// Thêm / Cập nhật Tài liệu & Giáo trình CAD (Hỗ trợ 2-3 ảnh minh họa + nhiều file & link Google Drive)
app.post("/api/admin/document", requireAdmin, upload.any(), (req, res) => {
  const db = readDb();
  if (!db.documents) db.documents = [];
  const { id, title, itemType, category, format, size, author, description, isFree, price, oldPrice, priceUsd, oldPriceUsd, previewPages, previewAll, existingImages, filesJson } = req.body;

  let doc = db.documents.find(d => d.id === id);
  if (!doc) {
    doc = {
      id: "doc_" + Date.now(),
      createdAt: new Date().toISOString()
    };
    db.documents.unshift(doc);
  }

  doc.title = title || "Tài liệu AutoCAD";
  doc.itemType = (itemType === "filecad" || category === "File CAD") ? "filecad" : "document";
  doc.category = category || (doc.itemType === "filecad" ? "File CAD" : "Giáo trình");
  doc.format = format || "PDF";
  doc.size = size || "10 MB";
  doc.author = author || "Tin Học Click";
  doc.description = description || "";
  if (req.body.downloadCount !== undefined && req.body.downloadCount !== "") {
    doc.downloadCount = parseInt(req.body.downloadCount) || 0;
  } else if (doc.downloadCount === undefined) {
    doc.downloadCount = 0;
  }

  // Giới hạn số trang đọc thử (-1 = xem hết toàn bộ trang, mặc định 10 trang)
  const rawPreview = parseInt(req.body.previewPages);
  if (previewAll === "true" || previewAll === true || rawPreview === -1) {
    doc.previewPages = -1;
  } else {
    doc.previewPages = rawPreview > 0 ? rawPreview : 10;
  }

  // Giá bán & Thiết lập có phí / miễn phí
  const isFreeFlag = (isFree === 'true' || isFree === true || Number(price) === 0);
  doc.isFree = isFreeFlag;
  doc.price = isFreeFlag ? 0 : (Number(price) || 0);
  doc.oldPrice = (!isFreeFlag && oldPrice) ? Number(oldPrice) : null;
  doc.priceUsd = isFreeFlag ? 0 : (Number(priceUsd) || 0);
  doc.oldPriceUsd = (!isFreeFlag && oldPriceUsd) ? Number(oldPriceUsd) : null;

  // 1. Xử lý danh sách ảnh minh họa (2 - 3 ảnh)
  let parsedExistingImages = [];
  try {
    if (existingImages) parsedExistingImages = JSON.parse(existingImages);
  } catch (e) {
    parsedExistingImages = [];
  }

  if (req.files && Array.isArray(req.files)) {
    req.files.forEach(f => persistFileToMongo(f));
  }

  const uploadedImageFiles = (req.files || []).filter(f => f.fieldname === 'docImages' || (f.mimetype && f.mimetype.startsWith('image/')));
  const newImageUrls = uploadedImageFiles.map(f => `/uploads/${f.filename}`);
  doc.images = [...parsedExistingImages, ...newImageUrls];

  // 2. Xử lý danh sách nhiều File & Link Google Drive
  let parsedFiles = [];
  try {
    if (filesJson) parsedFiles = JSON.parse(filesJson);
  } catch (e) {
    parsedFiles = [];
  }

  // Khớp các file upload mới từ máy tính với fileKey tương ứng
  const uploadedDocFiles = (req.files || []).filter(f => f.fieldname.startsWith('file_upload_') || f.fieldname === 'docFile');
  parsedFiles = parsedFiles.map((item, idx) => {
    if (item.type === 'local') {
      const matchFile = uploadedDocFiles.find(f => f.fieldname === item.fileKey || f.fieldname === `file_upload_${idx}`);
      if (matchFile) {
        item.url = `/uploads/${matchFile.filename}`;
      }
    }
    return item;
  });

  doc.files = parsedFiles;

  // Cập nhật downloadUrl & downloadType chính (để tương thích ngược)
  if (doc.files.length > 0) {
    doc.downloadUrl = doc.files[0].url || "";
    doc.downloadType = doc.files[0].type || "link";
  } else if (req.body.downloadUrl) {
    doc.downloadUrl = req.body.downloadUrl || "";
    doc.downloadType = req.body.downloadType || "link";
    doc.files = [{ id: 'f_' + Date.now(), name: doc.title, url: doc.downloadUrl, type: doc.downloadType, size: doc.size }];
  }

  writeDb(db);
  res.json({ success: true, document: doc });
});

// Helper tìm URL Google Drive của file PDF (ưu tiên file PDF, bỏ qua file RAR/ZIP)
function findPdfDriveUrl(doc) {
  if (doc.files && doc.files.length > 0) {
    const driveFiles = doc.files.filter(f => f.url && f.url.includes("drive.google.com"));
    if (driveFiles.length > 0) {
      const explicitPdf = driveFiles.find(f =>
        (f.name && f.name.toLowerCase().includes("pdf")) ||
        (f.url && f.url.toLowerCase().includes(".pdf"))
      );
      if (explicitPdf) return explicitPdf.url;
      const nonArchive = driveFiles.find(f => {
        const n = (f.name || "").toLowerCase();
        return !n.includes(".rar") && !n.includes(".zip") && !n.includes("rar") && !n.includes(".dwg");
      });
      if (nonArchive) return nonArchive.url;
      return driveFiles[0].url;
    }
  }
  if (doc.downloadUrl && doc.downloadUrl.includes("drive.google.com")) {
    return doc.downloadUrl;
  }
  return null;
}

// ==============================================================
// API XEM TRƯỚC PDF ĐÃ TẮT ĐỂ TỐI ƯU BĂNG THÔNG SERVER
// ==============================================================
app.get("/api/public/pdf-preview-slice/:docId", (req, res) => {
  return res.status(410).send("Chức năng đọc thử PDF trực tiếp đã được tắt.");
});

// API LẤY THÔNG TIN TÀI LIỆU (KHÔNG NẠP FILE PDF ĐỂ TIẾT KIỆM BĂNG THÔNG)
app.get("/api/public/pdf-doc-info/:docId", (req, res) => {
  try {
    const { docId } = req.params;
    const db = readDb();
    const doc = (db.documents || []).find(d => d.id === docId);
    if (!doc) return res.status(404).json({ error: "Không tìm thấy" });
    return res.json({
      id: doc.id,
      title: doc.title,
      previewDisabled: true,
      price: doc.price || 0,
      isFree: doc.isFree
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Xóa tài liệu
app.delete("/api/admin/document/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  if (!db.documents) db.documents = [];
  db.documents = db.documents.filter(d => d.id !== id);
  writeDb(db);
  res.json({ success: true });
});

// ==============================================================
// API KÍCH HOẠT & KHÓA BẢN QUYỀN LISPCAD THEO 1 MÁY DUY NHẤT (MACHINE ID)
// ==============================================================
function handleActivateLisp(req, res) {
  const orderCodeRaw = (req.body && req.body.orderCode) || (req.query && req.query.orderCode) || "";
  const machineIdRaw = (req.body && req.body.machineId) || (req.query && req.query.machineId) || "";
  const format = (req.query && req.query.format) || (req.body && req.body.format) || "json";

  const cleanInput = String(orderCodeRaw)
    .trim()
    .toUpperCase()
    .replace(/^#+/, "")
    .replace(/\s+/g, "");
  const machineId = String(machineIdRaw).trim();

  const reply = (ok, statusCode, status, message, extra = {}) => {
    if (format === "text") {
      return res.status(statusCode).type("text/plain; charset=utf-8").send(ok ? "OK" : `DENIED:${message}`);
    }
    return res.status(statusCode).json({ ok, status, message, ...extra });
  };

  if (!cleanInput || !machineId) {
    return reply(false, 400, "MISSING_PARAMS", "Thieu ma don hang hoac ma may tinh!");
  }

  const db = readDb();
  const orders = db.orders || [];

  // 1. Tạo danh sách mã ứng viên (loại bỏ tiền tố LISPCAD / LISP nếu khách copy nhầm nội dung chuyển khoản)
  const candidates = [cleanInput];
  const strippedPrefix = cleanInput.replace(/^(?:LISPCAD|LISP)[_-]?/, "");
  if (strippedPrefix && strippedPrefix !== cleanInput && strippedPrefix.length >= 4) {
    candidates.push(strippedPrefix);
  }

  let order = orders.find(o => candidates.includes(String(o.orderCode || "").trim().toUpperCase()));

  // 2. Nếu không khớp mã đơn -> kiểm tra xem khách có nhập nhầm Số điện thoại không
  if (!order) {
    const inputDigits = cleanInput.replace(/\D/g, "").replace(/^84/, "0");
    if (inputDigits.length >= 9 && inputDigits.length <= 11) {
      const paidByPhone = orders.filter(o => {
        const p = String(o.customerPhone || "").replace(/\D/g, "").replace(/^84/, "0");
        return p && p === inputDigits && o.status === "PAID";
      });
      if (paidByPhone.length > 0) {
        // Ưu tiên đơn đã kích hoạt trên đúng máy này, hoặc đơn chưa kích hoạt mới nhất
        order = paidByPhone.find(o => o.activatedMachineId === machineId)
          || [...paidByPhone].reverse().find(o => !o.activatedMachineId)
          || paidByPhone[paidByPhone.length - 1];
      }
    }
  }

  if (!order) {
    console.log(`⚠️ [License] Không tìm thấy mã: "${orderCodeRaw}" (clean: "${cleanInput}") từ máy ${machineId}`);
    if (cleanInput === "CAD123456" || cleanInput === "123456") {
      return reply(
        false,
        404,
        "EXAMPLE_CODE",
        "Ban dang nhap ma vi du (CAD123456)! Hay nhap dung MA DON HANG cua ban (xem trong Email/Zalo hoac trang tai file)."
      );
    }
    return reply(
      false,
      404,
      "NOT_FOUND",
      "Ma don hang khong ton tai! Kiem tra lai Ma don hang trong Email/Zalo hoac vao tinhocclick.com -> Lay lai link da mua."
    );
  }
  if (order.status !== "PAID") {
    return reply(false, 403, "UNPAID", "Don hang nay chua thanh toan thanh cong!");
  }

  if (!order.activatedMachineId) {
    order.activatedMachineId = machineId;
    order.activatedAt = new Date().toISOString();
    writeDb(db);
    console.log(`🔐 [License] Kích hoạt lần đầu đơn #${order.orderCode} cho máy: ${machineId}`);
    return reply(true, 200, "ACTIVATED", "Kich hoat ban quyen 1 may thanh cong!", { machineId, orderCode: order.orderCode });
  }

  if (order.activatedMachineId === machineId) {
    return reply(true, 200, "VERIFIED", "Ban quyen hop le!", { machineId, orderCode: order.orderCode });
  }

  console.log(`⛔ [License] Từ chối đơn #${order.orderCode}: đã khóa máy ${order.activatedMachineId}, thử chạy trên ${machineId}`);
  return reply(false, 403, "MACHINE_MISMATCH", "Ma don hang nay da duoc kich hoat tren 1 may tinh khac!");
}

app.get("/api/public/activate-lisp", handleActivateLisp);
app.post("/api/public/activate-lisp", handleActivateLisp);

// Admin bấm duyệt đơn thủ công
app.post("/api/admin/order/approve", requireAdmin, (req, res) => {
  const { orderCode } = req.body;
  const db = readDb();
  const order = db.orders.find(o => o.orderCode === orderCode);

  if (!order) {
    return res.status(404).json({ error: "Không tìm thấy đơn hàng" });
  }

  approveOrderAndBundle(order, db);
  writeDb(db);
  res.json({ success: true, message: "Đã duyệt đơn hàng thành công!" });
});

// Admin reset khóa mã máy (cho phép khách kích hoạt lại trên máy mới)
app.post("/api/admin/order/reset-machine", requireAdmin, (req, res) => {
  const { orderCode } = req.body;
  const db = readDb();
  const order = (db.orders || []).find(o => o.orderCode === orderCode);
  if (!order) {
    return res.status(404).json({ error: "Không tìm thấy đơn hàng" });
  }
  order.activatedMachineId = null;
  order.activatedAt = null;
  writeDb(db);
  res.json({ success: true, message: `Đã reset mã máy cho đơn #${order.orderCode}!` });
});

// Xóa đơn hàng
app.delete("/api/admin/order/:orderCode", requireAdmin, (req, res) => {
  const { orderCode } = req.params;
  const db = readDb();
  db.orders = db.orders.filter(o => o.orderCode !== orderCode);
  writeDb(db);
  res.json({ success: true });
});

// ==========================================
// QUẢN LÝ BÀI VIẾT BLOG & TÀI LIỆU MIỄN PHÍ
// ==========================================
function slugifyTitle(str) {
  return String(str || "bai-viet")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || ("bai-viet-" + Date.now());
}

app.post("/api/admin/blog-post", requireAdmin, upload.fields([
  { name: "imageFiles", maxCount: 10 }
]), (req, res) => {
  const db = readDb();
  const posts = ensureBlogPosts(db);
  const { id, title, tag, desc, content, downloadUrl, unlockPass, downloadCount, readTime, isActive, enableCountdown, existingImages, imageUrls } = req.body;

  let post = posts.find(p => p.id === id);
  const isNew = !post;
  if (!post) {
    post = {
      id: id || ("post_" + Date.now()),
      createdAt: new Date().toISOString()
    };
  }

  post.title = (title || "Bài viết mới").trim();
  post.tag = (tag || "Kiến thức AutoCAD").trim();
  post.desc = (desc || "").trim();
  post.content = content || "";
  post.downloadUrl = (downloadUrl || "").trim();
  post.unlockPass = (unlockPass || "").trim();
  if (downloadCount !== undefined && downloadCount !== "") {
    post.downloadCount = Math.max(0, parseInt(downloadCount, 10) || 0);
  } else if (post.downloadCount === undefined) {
    post.downloadCount = 0;
  }
  post.readTime = (readTime || "5 phút đọc").trim();
  post.isActive = isActive !== "false" && isActive !== false;
  post.enableCountdown = enableCountdown === "true" || enableCountdown === true;
  if (!post.date) {
    const d = new Date();
    post.date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  }
  if (!post.slug) {
    let baseSlug = slugifyTitle(post.title);
    if (posts.some(p => p.id !== post.id && p.slug === baseSlug)) {
      baseSlug += "-" + Date.now().toString().slice(-4);
    }
    post.slug = baseSlug;
  }

  let parsedExisting = [];
  try {
    if (existingImages) parsedExisting = JSON.parse(existingImages);
  } catch (_) { parsedExisting = []; }
  if (!Array.isArray(parsedExisting)) parsedExisting = [];

  const uploaded = [];
  if (req.files && req.files.imageFiles) {
    const fls = Array.isArray(req.files.imageFiles) ? req.files.imageFiles : [req.files.imageFiles];
    fls.forEach(f => {
      uploaded.push(`/uploads/${f.filename}`);
      persistFileToMongo(f);
    });
  }

  const manualUrls = String(imageUrls || "")
    .split(/[\n,]+/)
    .map(s => s.trim())
    .filter(Boolean);

  post.images = [...new Set([...parsedExisting, ...uploaded, ...manualUrls])];

  if (isNew) posts.unshift(post);
  writeDb(db);
  res.json({ success: true, post });
});

app.post("/api/admin/blog-post/:id/toggle-countdown", requireAdmin, (req, res) => {
  const db = readDb();
  const posts = ensureBlogPosts(db);
  const post = posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: "Không tìm thấy bài viết" });
  post.enableCountdown = !Boolean(post.enableCountdown);
  writeDb(db);
  res.json({ success: true, id: post.id, enableCountdown: post.enableCountdown });
});

app.delete("/api/admin/blog-post/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const posts = ensureBlogPosts(db);
  db.blogPosts = posts.filter(p => p.id !== req.params.id);
  writeDb(db);
  res.json({ success: true });
});

app.post("/api/admin/free-doc-pass", requireAdmin, (req, res) => {
  const db = readDb();
  const nextPass = String((req.body && req.body.freeDocPass) || "").trim();
  if (!nextPass) return res.status(400).json({ error: "Vui lòng nhập mật khẩu hợp lệ" });
  if (!db.paymentSettings) db.paymentSettings = {};
  db.paymentSettings.freeDocPass = nextPass;
  writeDb(db);
  res.json({ success: true, freeDocPass: nextPass });
});

// ==========================================
// 3. API TÀI KHOẢN HỌC VIÊN & KHÓA HỌC 2D
// ==========================================

// Đăng ký tài khoản học viên
app.post("/api/user/register", (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !password || (!email && !phone)) {
    return res.status(400).json({ error: "Vui lòng nhập đầy đủ Họ tên, Số điện thoại/Email và Mật khẩu" });
  }
  const db = readDb();
  if (!db.users) db.users = [];

  const cleanPhone = (phone || "").trim();
  const cleanEmail = (email || "").trim().toLowerCase();

  const exists = db.users.find(u => 
    (cleanEmail && u.email && u.email.toLowerCase() === cleanEmail) || 
    (cleanPhone && u.phone && u.phone === cleanPhone)
  );

  if (exists) {
    return res.status(400).json({ error: "Số điện thoại hoặc Email này đã có tài khoản. Vui lòng bấm Đăng nhập!" });
  }

  const newUser = {
    id: "usr_" + Date.now(),
    name: name.trim(),
    email: cleanEmail,
    phone: cleanPhone,
    password: password,
    role: "Học viên",
    enrolledCourses: [],
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDb(db);

  res.cookie("student_token", newUser.id, { httpOnly: true, maxAge: 90 * 24 * 3600 * 1000 });
  return res.json({
    success: true,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      enrolledCourses: newUser.enrolledCourses,
      role: newUser.role
    }
  });
});

// Đăng nhập học viên
app.post("/api/user/login", (req, res) => {
  const { emailOrPhone, password } = req.body;
  if (!emailOrPhone || !password) {
    return res.status(400).json({ error: "Vui lòng nhập số điện thoại/email và mật khẩu" });
  }
  const db = readDb();
  if (!db.users) db.users = [];

  const q = emailOrPhone.trim().toLowerCase();
  const user = db.users.find(u => 
    ((u.email && u.email.toLowerCase() === q) || (u.phone && u.phone === q)) && 
    u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: "Tài khoản hoặc mật khẩu không chính xác!" });
  }

  res.cookie("student_token", user.id, { httpOnly: true, maxAge: 90 * 24 * 3600 * 1000 });
  return res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      enrolledCourses: user.enrolledCourses || [],
      role: user.role
    }
  });
});

// Lấy thông tin tài khoản đang đăng nhập
app.get("/api/user/me", (req, res) => {
  const studentId = req.cookies.student_token || req.headers["x-student-id"];
  const db = readDb();
  if (!db.users || !studentId) {
    return res.json({ user: null });
  }
  const user = db.users.find(u => u.id === studentId);
  if (!user) {
    return res.json({ user: null });
  }
  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      enrolledCourses: user.enrolledCourses || [],
      role: user.role
    }
  });
});

// Đăng xuất học viên
app.post("/api/user/logout", (req, res) => {
  res.clearCookie("student_token");
  res.json({ success: true });
});

// Lấy danh sách tất cả bài học (Kèm trạng thái Khóa / Mở khóa đối với học viên)
app.get("/api/course/lessons", (req, res) => {
  const db = readDb();
  const studentId = req.cookies.student_token || req.headers["x-student-id"];
  const adminToken = req.cookies.admin_auth || req.headers.authorization;
  const isAdmin = adminToken && adminToken === "auth_" + db.adminPassword;

  let hasEnrolled = false;
  let currentUser = null;
  if (db.users && studentId) {
    currentUser = db.users.find(u => u.id === studentId);
    if (currentUser && currentUser.enrolledCourses && currentUser.enrolledCourses.includes("prod_course_2d")) {
      hasEnrolled = true;
    }
  }

  const lessons = (db.lessons || []).map(l => {
    const isLocked = Boolean(l.isLocked);
    const canAccess = isAdmin || hasEnrolled || !isLocked;
    return {
      id: l.id,
      lessonNumber: l.lessonNumber,
      title: l.title,
      duration: l.duration,
      isLocked: isLocked,
      canAccess: canAccess,
      description: l.description,
      hasQuiz: Boolean(l.quiz && l.quiz.length > 0)
    };
  });

  const courseProd = (db.products || []).find(p => p.id === "prod_course_2d" || p.category === "Khóa học" || (p.name && p.name.includes("Khóa học")));

  res.json({
    success: true,
    courseTitle: "Khóa học AutoCAD 2D",
    coursePrice: courseProd ? Number(courseProd.price) : 299000,
    courseOldPrice: courseProd ? Number(courseProd.oldPrice) : 590000,
    courseId: courseProd ? courseProd.id : "prod_course_2d",
    hasEnrolled: hasEnrolled,
    isAdmin: isAdmin,
    currentUser: currentUser ? { name: currentUser.name, phone: currentUser.phone } : null,
    totalLessons: lessons.length,
    lessons: lessons
  });
});

// Cập nhật học phí Khóa học AutoCAD 2D từ trang Admin
app.post("/api/admin/course-price", requireAdmin, (req, res) => {
  const db = readDb();
  const { price, oldPrice } = req.body;
  if (!db.products) db.products = [];
  let course = db.products.find(p => p.id === "prod_course_2d" || p.category === "Khóa học" || (p.name && p.name.includes("Khóa học")));
  if (!course) {
    course = {
      id: "prod_course_2d",
      name: "Khóa học AutoCAD 2D Từ Cơ Bản Đến Nâng Cao",
      category: "Khóa học",
      price: Number(price) || 299000,
      oldPrice: Number(oldPrice) || 590000,
      description: "Khóa học video bài giảng AutoCAD 2D bài bản từ cơ bản đến nâng cao, thực chiến bản vẽ kỹ thuật.",
      commands: "ACAD 2D",
      instructions: "Khóa học trực tuyến kèm bộ giáo trình và file bài tập thực hành. Học viên được hỗ trợ trọn đời.",
      downloadType: "local",
      downloadUrl: "/files/AutoCAD_Pro_Toolbox.lsp",
      isActive: true,
      imageUrl: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=600",
      createdAt: new Date().toISOString()
    };
    db.products.push(course);
  } else {
    course.id = "prod_course_2d";
    course.category = "Khóa học";
    if (price !== undefined) course.price = Number(price);
    if (oldPrice !== undefined) course.oldPrice = Number(oldPrice);
  }
  writeDb(db);
  res.json({ success: true, course });
});

// Xem chi tiết 1 bài học
app.get("/api/course/lesson/:id", (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const lesson = (db.lessons || []).find(l => l.id === id);
  if (!lesson) {
    return res.status(404).json({ error: "Không tìm thấy bài học này" });
  }

  const studentId = req.cookies.student_token || req.headers["x-student-id"];
  const adminToken = req.cookies.admin_auth || req.headers.authorization;
  const isAdmin = adminToken && adminToken === "auth_" + db.adminPassword;

  let hasEnrolled = false;
  if (db.users && studentId) {
    const u = db.users.find(u => u.id === studentId);
    if (u && u.enrolledCourses && u.enrolledCourses.includes("prod_course_2d")) {
      hasEnrolled = true;
    }
  }

  const isLocked = Boolean(lesson.isLocked);
  const canAccess = isAdmin || hasEnrolled || !isLocked;

  if (!canAccess) {
    return res.json({
      id: lesson.id,
      lessonNumber: lesson.lessonNumber,
      title: lesson.title,
      duration: lesson.duration,
      description: lesson.description,
      isLocked: true,
      canAccess: false,
      message: "Bài học đã bị khóa. Vui lòng đăng nhập và mua Khóa học AutoCAD 2D để mở khóa toàn bộ bài giảng."
    });
  }

  res.json({
    id: lesson.id,
    lessonNumber: lesson.lessonNumber,
    title: lesson.title,
    duration: lesson.duration,
    isLocked: isLocked,
    canAccess: true,
    videoUrl: lesson.videoUrl,
    description: lesson.description,
    summary: lesson.summary || [],
    keyNotes: lesson.keyNotes || [],
    pdfUrl: lesson.pdfUrl || "",
    dwgUrl: lesson.dwgUrl || "",
    quiz: lesson.quiz || []
  });
});

// Admin toggle Khóa / Mở khóa bài giảng 1-click
app.post("/api/admin/lessons/:id/toggle-lock", requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const lesson = (db.lessons || []).find(l => l.id === id);
  if (!lesson) {
    return res.status(404).json({ error: "Không tìm thấy bài học" });
  }
  lesson.isLocked = !lesson.isLocked;
  writeDb(db);
  res.json({ success: true, isLocked: lesson.isLocked, message: lesson.isLocked ? "Đã khóa bài học" : "Đã mở khóa bài học (cho học thử)" });
});

// Admin thêm / sửa bài giảng
app.post("/api/admin/lesson", requireAdmin, (req, res) => {
  const { id, title, duration, videoUrl, description, summary, keyNotes, pdfUrl, dwgUrl, isLocked, lessonNumber } = req.body;
  const db = readDb();
  if (!db.lessons) db.lessons = [];

  let lesson = db.lessons.find(l => l.id === id);
  if (!lesson) {
    lesson = {
      id: "lesson-2d-" + Date.now(),
      courseId: "prod_course_2d",
      lessonNumber: db.lessons.length + 1,
      createdAt: new Date().toISOString()
    };
    db.lessons.push(lesson);
  }

  lesson.title = title || "Bài học mới";
  lesson.duration = duration || "15:00";
  lesson.videoUrl = videoUrl || "";
  lesson.description = description || "";
  lesson.summary = Array.isArray(summary) ? summary : (summary ? summary.split("\n").map(s => s.trim()).filter(Boolean) : []);
  lesson.keyNotes = Array.isArray(keyNotes) ? keyNotes : (keyNotes ? keyNotes.split("\n").map(s => s.trim()).filter(Boolean) : []);
  lesson.pdfUrl = pdfUrl || "";
  lesson.dwgUrl = dwgUrl || "";
  lesson.isLocked = isLocked === true || isLocked === "true";
  if (lessonNumber) lesson.lessonNumber = Number(lessonNumber);

  writeDb(db);
  res.json({ success: true, lesson });
});

// Admin xóa bài giảng
app.delete("/api/admin/lesson/:id", requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  db.lessons = (db.lessons || []).filter(l => l.id !== id);
  writeDb(db);
  res.json({ success: true });
});

// Admin xem danh sách học viên
app.get("/api/admin/students", requireAdmin, (req, res) => {
  const db = readDb();
  res.json({ success: true, students: db.users || [] });
});

// Admin kích hoạt / hủy kích hoạt khóa học cho học viên thủ công
app.post("/api/admin/students/:id/toggle-enroll", requireAdmin, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const user = (db.users || []).find(u => u.id === id);
  if (!user) return res.status(404).json({ error: "Không tìm thấy học viên" });
  if (!user.enrolledCourses) user.enrolledCourses = [];
  const idx = user.enrolledCourses.indexOf("prod_course_2d");
  if (idx > -1) {
    user.enrolledCourses.splice(idx, 1);
  } else {
    user.enrolledCourses.push("prod_course_2d");
  }
  writeDb(db);
  res.json({ success: true, enrolledCourses: user.enrolledCourses });
});

// Khởi chạy Server
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 Trang web đang chạy tại: http://localhost:${PORT}`);
  console.log(`🔑 Trang quản trị Admin: http://localhost:${PORT}/admin.html`);
  console.log(`👉 Mật khẩu Admin mặc định: admin`);
  console.log(`======================================================\n`);
});
