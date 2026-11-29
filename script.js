/* ============================================================
   PENGATURAN (edit di bagian ini saja)
   ============================================================ */

// Daftar frame. Tambah, hapus, atau ganti warnanya sesuka hati.
const FRAMES = [
  { id: "alkateri", nama: "Alkateri", hex: "#0d0e13", tema: "alkateri", caption: "Alkateri",
    swatch: "radial-gradient(circle at 30% 30%, #7a63b4, #0d0e13 70%)",
    ket: "Kabut shoegaze dan post-rock, gelap keunguan." },
  { id: "dongker", nama: "Dongker", hex: "#1b2a49", tema: "dongker", caption: "Dongker",
    swatch: "linear-gradient(135deg, #1b2a49 58%, #f2c94c 58%)",
    ket: "Zine punk 70-an, dongker dengan label kuning." },
  { id: "skena", nama: "Skena Bandung", hex: "#1b2a49", tema: "skena", caption: "Skena Bandung",
    swatch: "linear-gradient(135deg, #5b4a8a 50%, #1b2a49 50%)",
    ket: "Setengah kabut, setengah punk, satu kota." },
  { id: "kremsusu", nama: "Krem Susu",   hex: "#efe6d6", caption: "Bilik Foto" },
  { id: "sage",     nama: "Hijau Sage",  hex: "#9fb09a", caption: "Bilik Foto" },
  { id: "pink",     nama: "Pink Permen", hex: "#f2b8c6", caption: "Bilik Foto" },
  { id: "hitam",    nama: "Hitam Matte", hex: "#161616", caption: "Bilik Foto" },
  { id: "putih",    nama: "Putih Polos", hex: "#f7f7f5", caption: "Bilik Foto" }
];

// Layout: jumlah kolom dan baris foto di dalam strip
const LAYOUTS = {
  strip3: { kolom: 1, baris: 3 },
  strip4: { kolom: 1, baris: 4 },
  grid4:  { kolom: 2, baris: 2 }
};

// Ukuran hasil (piksel)
const FOTO_W = 520;
const FOTO_H = 390;
const PAD = 44;
const GAP = 26;
const FOOTER = 130;

/* ============================================================
   KODE UTAMA
   ============================================================ */

const $ = (s) => document.querySelector(s);

const state = {
  frame: FRAMES[0],
  layout: "strip4",
  timer: 3,
  filter: "normal",
  caption: "Bilik Foto",
  captionManual: false,
  shots: [],
  sibuk: false,
  stream: null
};

const video = $("#video");
const viewfinder = $("#viewfinder");
const stripCanvas = $("#strip");
const statusEl = $("#status");
const btnMulai = $("#btn-mulai");
const btnUlang = $("#btn-ulang");
const btnUnduh = $("#btn-unduh");

const FILTER_CSS = {
  normal: "none",
  bw: "grayscale(1) contrast(1.1)",
  sepia: "sepia(0.85)",
  film: "contrast(1.12) saturate(1.1) sepia(0.2)"
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setStatus = (t) => { statusEl.textContent = t; };

function nadaWarna(hex) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "terang" : "gelap";
}

/* ---------- Kamera ---------- */

async function nyalakanKamera() {
  if (state.stream) return true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus("Browser ini tidak mendukung kamera. Coba Chrome, Edge, Firefox, atau Safari terbaru.");
    return false;
  }
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    });
    video.srcObject = state.stream;
    await video.play();
    viewfinder.classList.add("nyala");
    setStatus("Kamera siap. Tekan Mulai foto.");
    return true;
  } catch (err) {
    const ditolak = err && (err.name === "NotAllowedError" || err.name === "SecurityError");
    setStatus(ditolak
      ? "Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser untuk situs ini, lalu muat ulang halaman."
      : "Kamera tidak ditemukan atau sedang dipakai aplikasi lain.");
    return false;
  }
}

$("#btn-kamera").addEventListener("click", nyalakanKamera);

/* ---------- Filter ---------- */

function terapkanFilter(ctx, w, h, jenis) {
  if (jenis === "normal") return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (jenis === "bw") {
      let y = 0.299 * r + 0.587 * g + 0.114 * b;
      y = clamp((y - 128) * 1.1 + 128);
      r = g = b = y;
    } else if (jenis === "sepia") {
      const nr = 0.393 * r + 0.769 * g + 0.189 * b;
      const ng = 0.349 * r + 0.686 * g + 0.168 * b;
      const nb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = clamp(nr); g = clamp(ng); b = clamp(nb);
    } else if (jenis === "film") {
      r = clamp((r - 128) * 1.12 + 128 + 8);
      g = clamp((g - 128) * 1.12 + 128 + 2);
      b = clamp((b - 128) * 1.12 + 128 - 8);
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
}

/* ---------- Ambil satu foto dari video ---------- */

function ambilFoto() {
  const c = document.createElement("canvas");
  c.width = FOTO_W;
  c.height = FOTO_H;
  const ctx = c.getContext("2d", { willReadFrequently: true });

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const rasio = FOTO_W / FOTO_H;
  let sw = vw, sh = vw / rasio;
  if (sh > vh) { sh = vh; sw = vh * rasio; }
  const sx = (vw - sw) / 2;
  const sy = (vh - sh) / 2;

  // Cermin, supaya sama seperti yang terlihat di layar
  ctx.save();
  ctx.translate(FOTO_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, FOTO_W, FOTO_H);
  ctx.restore();

  terapkanFilter(ctx, FOTO_W, FOTO_H, state.filter);
  return c;
}

/* ---------- Susun strip ---------- */

/* ---------- Gambar strip ---------- */

// Pengacak dengan benih tetap, supaya dekorasi tidak berubah-ubah tiap digambar ulang
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jalurBulat(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

// Tulis teks dengan jarak antar huruf (dibuat manual supaya jalan di semua browser)
function teksSpasi(ctx, teks, cx, y, spasi, maksLebar) {
  const huruf = Array.from(teks);
  const lebar = huruf.map((h) => ctx.measureText(h).width);
  const jumlah = lebar.reduce((a, b) => a + b, 0);
  if (huruf.length > 1 && jumlah + spasi * (huruf.length - 1) > maksLebar) {
    spasi = Math.max(0, (maksLebar - jumlah) / (huruf.length - 1));
  }
  const total = jumlah + spasi * Math.max(0, huruf.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = "left";
  huruf.forEach((h, i) => { ctx.fillText(h, x, y); x += lebar[i] + spasi; });
  ctx.textAlign = "center";
}

function slotPolos(ctx, x, y, shot, terang) {
  ctx.save();
  jalurBulat(ctx, x, y, FOTO_W, FOTO_H, 10);
  ctx.clip();
  if (shot) {
    ctx.drawImage(shot, x, y, FOTO_W, FOTO_H);
  } else {
    ctx.fillStyle = terang ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.13)";
    ctx.fillRect(x, y, FOTO_W, FOTO_H);
  }
  ctx.restore();
}

function footerPolos(ctx, w, h, cap, tgl, warna) {
  const cx = w / 2;
  const y = h - FOOTER + 66;
  ctx.fillStyle = warna;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = "800 44px Syne, system-ui, sans-serif";
  ctx.fillText(cap, cx, y, w - PAD * 2);
  ctx.globalAlpha = 0.75;
  ctx.font = "500 22px Manrope, system-ui, sans-serif";
  ctx.fillText(tgl, cx, y + 38);
  ctx.globalAlpha = 1;
}

/* ----- Gaya Alkateri: kabut shoegaze, gelap keunguan ----- */

function bgAlkateri(ctx, w, h) {
  ctx.fillStyle = "#0d0e13";
  ctx.fillRect(0, 0, w, h);
  const r = rng(11);
  const warna = ["91,74,138", "60,90,122", "122,74,98", "74,60,120"];
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 7; i++) {
    const cx = r() * w, cy = r() * h;
    const rad = (0.45 + r() * 0.5) * Math.max(w, h) * 0.55;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const c = warna[i % warna.length];
    g.addColorStop(0, "rgba(" + c + ",0.55)");
    g.addColorStop(1, "rgba(" + c + ",0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = "rgba(255,255,255," + (0.03 + r() * 0.05).toFixed(3) + ")";
    ctx.fillRect(r() * w, r() * h, 1.6, 1.6);
  }
}

function slotAlkateri(ctx, x, y, i, shot) {
  ctx.save();
  ctx.shadowColor = "rgba(150,130,220,0.45)";
  ctx.shadowBlur = 36;
  ctx.fillStyle = "#0d0e13";
  jalurBulat(ctx, x, y, FOTO_W, FOTO_H, 10);
  ctx.fill();
  ctx.restore();
  slotPolos(ctx, x, y, shot, false);
  if (shot) {
    ctx.save();
    jalurBulat(ctx, x, y, FOTO_W, FOTO_H, 10);
    ctx.clip();
    ctx.fillStyle = "rgba(110,90,170,0.10)";
    ctx.fillRect(x, y, FOTO_W, FOTO_H);
    ctx.restore();
  }
}

function footerAlkateri(ctx, w, h, cap, tgl) {
  const cx = w / 2;
  const y = h - FOOTER + 66;
  ctx.fillStyle = "#e9e6f5";
  ctx.textBaseline = "alphabetic";
  ctx.font = "500 40px Manrope, system-ui, sans-serif";
  teksSpasi(ctx, cap.toLowerCase(), cx, y, 10, w - PAD * 2);
  ctx.globalAlpha = 0.6;
  ctx.font = "500 20px Manrope, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tgl, cx, y + 36);
  ctx.globalAlpha = 1;
}

/* ----- Gaya Dongker: zine punk 70-an, dongker dan kuning ----- */

function bgDongker(ctx, w, h) {
  ctx.fillStyle = "#1b2a49";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let j = 0, y = 12; y < h; y += 24, j++) {
    for (let x = (j % 2 ? 24 : 12); x < w; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const r = rng(5);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = "rgba(255,255,255," + (0.05 + r() * 0.08).toFixed(3) + ")";
    const s = 1 + r() * 1.6;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
}

function selotip(ctx, px, py, sudut) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(sudut);
  ctx.fillStyle = "rgba(242,201,76,0.88)";
  ctx.fillRect(-42, -12, 84, 24);
  ctx.restore();
}

function slotDongker(ctx, x, y, i, shot) {
  const r = rng(100 + i);
  const sudut = (r() - 0.5) * 0.035;
  const hw = FOTO_W / 2, hh = FOTO_H / 2;
  ctx.save();
  ctx.translate(x + hw, y + hh);
  ctx.rotate(sudut);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(-hw - 3, -hh - 3, FOTO_W + 20, FOTO_H + 20);
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(-hw - 10, -hh - 10, FOTO_W + 20, FOTO_H + 20);
  if (shot) {
    ctx.drawImage(shot, -hw, -hh, FOTO_W, FOTO_H);
  } else {
    ctx.fillStyle = "#2c3d63";
    ctx.fillRect(-hw, -hh, FOTO_W, FOTO_H);
  }
  selotip(ctx, -hw + 34, -hh - 6, -0.5);
  selotip(ctx, hw - 34, -hh - 6, 0.5);
  ctx.restore();
}

function footerDongker(ctx, w, h, cap, tgl) {
  const lx = PAD, lw = w - PAD * 2;
  const ly = h - FOOTER + 14, lh = 96;
  ctx.save();
  ctx.translate(w / 2, ly + lh / 2);
  ctx.rotate(-0.018);
  ctx.fillStyle = "#d7263d";
  ctx.fillRect(-lw / 2 + 8, -lh / 2 + 8, lw, lh);
  ctx.fillStyle = "#f2c94c";
  ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
  ctx.fillStyle = "#1b2a49";
  ctx.textBaseline = "alphabetic";
  ctx.font = "800 44px Syne, system-ui, sans-serif";
  teksSpasi(ctx, cap.toUpperCase(), 0, 6, 4, lw - 40);
  ctx.globalAlpha = 0.8;
  ctx.font = "700 20px Manrope, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tgl, 0, 34);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ----- Gaya Skena Bandung: setengah kabut, setengah punk ----- */

function bgSkena(ctx, w, h) {
  bgAlkateri(ctx, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h * 0.7);
  ctx.lineTo(w, h * 0.45);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  bgDongker(ctx, w, h);
  ctx.restore();
  ctx.strokeStyle = "#f2c94c";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.7);
  ctx.lineTo(w, h * 0.45);
  ctx.stroke();
}

function slotSkena(ctx, x, y, i, shot) {
  ctx.fillStyle = "#f4f1e8";
  ctx.fillRect(x - 8, y - 8, FOTO_W + 16, FOTO_H + 16);
  if (shot) {
    ctx.drawImage(shot, x, y, FOTO_W, FOTO_H);
  } else {
    ctx.fillStyle = "#2a2b38";
    ctx.fillRect(x, y, FOTO_W, FOTO_H);
  }
}

function footerSkena(ctx, w, h, cap, tgl) {
  const cx = w / 2;
  const y = h - FOOTER + 62;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.font = "800 44px Syne, system-ui, sans-serif";
  teksSpasi(ctx, cap, cx, y, 2, w - PAD * 2);
  ctx.fillStyle = "#f2c94c";
  ctx.font = "700 20px Manrope, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tgl, cx, y + 36);
}

/* ----- Daftar gaya ----- */

const TEMA = {
  polos: {
    bg: (ctx, w, h, f) => { ctx.fillStyle = f.hex; ctx.fillRect(0, 0, w, h); },
    slot: (ctx, x, y, i, shot, f) => slotPolos(ctx, x, y, shot, nadaWarna(f.hex) === "terang"),
    footer: (ctx, w, h, cap, tgl, f) =>
      footerPolos(ctx, w, h, cap, tgl, nadaWarna(f.hex) === "terang" ? "#1a1816" : "#ffffff")
  },
  alkateri: { bg: bgAlkateri, slot: slotAlkateri, footer: footerAlkateri },
  dongker:  { bg: bgDongker,  slot: slotDongker,  footer: footerDongker },
  skena:    { bg: bgSkena,    slot: slotSkena,    footer: footerSkena }
};

function gambarStrip() {
  const lay = LAYOUTS[state.layout];
  const lebar = lay.kolom * FOTO_W + (lay.kolom - 1) * GAP + PAD * 2;
  const tinggi = lay.baris * FOTO_H + (lay.baris - 1) * GAP + PAD + FOOTER;

  stripCanvas.width = lebar;
  stripCanvas.height = tinggi;
  const ctx = stripCanvas.getContext("2d");
  const tema = TEMA[state.frame.tema || "polos"];

  tema.bg(ctx, lebar, tinggi, state.frame);

  const total = lay.kolom * lay.baris;
  for (let i = 0; i < total; i++) {
    const kol = i % lay.kolom;
    const bar = Math.floor(i / lay.kolom);
    const x = PAD + kol * (FOTO_W + GAP);
    const y = PAD + bar * (FOTO_H + GAP);
    tema.slot(ctx, x, y, i, state.shots[i], state.frame);
  }

  const tgl = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  tema.footer(ctx, lebar, tinggi, state.caption || "", tgl, state.frame);
}

/* ---------- Sesi foto ---------- */

function kilat() {
  const f = $("#flash");
  f.classList.remove("nyala");
  void f.offsetWidth;
  f.classList.add("nyala");
}

function kunciKontrol(kunci) {
  state.sibuk = kunci;
  btnMulai.disabled = kunci;
  document.querySelectorAll(".seg button, .swatch, #caption").forEach((el) => {
    if (el.classList.contains("swatch") || el.id === "caption") return; // frame dan tulisan boleh diubah kapan saja
    el.disabled = kunci;
  });
  btnUlang.disabled = kunci || state.shots.length === 0;
  btnUnduh.disabled = kunci || state.shots.length === 0;
}

async function mulaiSesi() {
  if (state.sibuk) return;
  const ok = await nyalakanKamera();
  if (!ok) return;

  const lay = LAYOUTS[state.layout];
  const jumlah = lay.kolom * lay.baris;
  state.shots = [];
  gambarStrip();
  kunciKontrol(true);

  const hitung = $("#hitung");
  for (let n = 0; n < jumlah; n++) {
    setStatus("Foto " + (n + 1) + " dari " + jumlah + ". Siap-siap bergaya.");
    for (let t = state.timer; t > 0; t--) {
      hitung.textContent = t;
      await sleep(1000);
    }
    hitung.textContent = "";
    kilat();
    state.shots.push(ambilFoto());
    gambarStrip();
    await sleep(900);
  }

  kunciKontrol(false);
  setStatus("Selesai. Kamu masih bisa ganti frame dan tulisan sebelum mengunduh.");
}

function ulang() {
  if (state.sibuk) return;
  state.shots = [];
  gambarStrip();
  btnUlang.disabled = true;
  btnUnduh.disabled = true;
  setStatus("Strip dikosongkan. Tekan Mulai foto untuk mengulang.");
}

function unduh() {
  stripCanvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    a.download = "bilik-foto-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
                 "-" + pad(d.getHours()) + pad(d.getMinutes()) + ".png";
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, "image/png");
}

/* ---------- UI ---------- */

// Swatch frame
const swatchBox = $("#swatches");
FRAMES.forEach((f) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "swatch";
  b.style.background = f.swatch || f.hex;
  b.dataset.id = f.id;
  b.setAttribute("aria-label", f.nama);
  b.title = f.nama;
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => pilihFrame(f.id));
  swatchBox.appendChild(b);
});

function pilihFrame(id) {
  state.frame = FRAMES.find((x) => x.id === id) || FRAMES[0];
  document.documentElement.style.setProperty("--frame", state.frame.hex);
  $("#nama-frame").textContent = state.frame.nama + (state.frame.ket ? ". " + state.frame.ket : "");
  if (!state.captionManual && state.frame.caption) {
    state.caption = state.frame.caption;
    $("#caption").value = state.caption;
  }
  document.querySelectorAll(".swatch").forEach((s) =>
    s.setAttribute("aria-pressed", String(s.dataset.id === state.frame.id)));
  gambarStrip();
}

// Tombol segmen (layout, timer, filter)
function segmen(idGrup, onPilih) {
  const grup = $(idGrup);
  grup.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.sibuk) return;
      grup.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      onPilih(btn.dataset.val);
    });
  });
}

segmen("#seg-layout", (v) => {
  state.layout = v;
  state.shots = [];
  btnUlang.disabled = true;
  btnUnduh.disabled = true;
  gambarStrip();
});
segmen("#seg-timer", (v) => { state.timer = parseInt(v, 10); });
segmen("#seg-filter", (v) => {
  state.filter = v;
  video.style.filter = FILTER_CSS[v];
});

$("#caption").addEventListener("input", (e) => {
  state.caption = e.target.value;
  state.captionManual = true;
  gambarStrip();
});

btnMulai.addEventListener("click", mulaiSesi);
btnUlang.addEventListener("click", ulang);
btnUnduh.addEventListener("click", unduh);

// Gambar ulang setelah font siap supaya tulisan di canvas memakai Syne dan Manrope
pilihFrame(FRAMES[0].id);
if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load('800 44px Syne'),
    document.fonts.load('500 22px Manrope')
  ]).then(gambarStrip).catch(() => {});
}
