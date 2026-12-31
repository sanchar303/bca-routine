const $ = id => document.getElementById(id);
const stage = $('stage'), img = $('routine'), dock = $('dock'), fab = $('fab');

$('today').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/* Image state */
const ready = () => { stage.classList.add('ready'); img.hidden = false; $('error').hidden = true; reset(); };
const failed = () => { stage.classList.add('ready'); img.hidden = true; $('error').hidden = false; };

/* Zoom and pan */
let s = 1, x = 0, y = 0, start = null, moved = false;
const points = new Map();

function box() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const k = Math.min(W / img.naturalWidth, H / img.naturalHeight) || 1;
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  return { W, H, w, h, ox: (W - w) / 2, oy: (H - h) / 2 };
}
const limit = (pos, view, off, size) => size * s <= view
  ? (view - size * s) / 2 - off * s
  : Math.min(-off * s, Math.max(view - (off + size) * s, pos));

function draw() {
  const b = box();
  x = limit(x, b.W, b.ox, b.w);
  y = limit(y, b.H, b.oy, b.h);
  img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
  stage.classList.toggle('zoomed', s > 1.01);
}
function zoomAt(px, py, next) {
  next = Math.min(6, Math.max(1, next));
  x = px - (px - x) * next / s;
  y = py - (py - y) * next / s;
  s = next;
  draw();
}
function reset() { s = 1; x = y = 0; draw(); }
const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const toggle = (px, py) => s > 1.01 ? reset() : zoomAt(px, py, stage.clientWidth < 700 ? 3.2 : 2.2);

stage.addEventListener('pointerdown', e => {
  if (e.button) return;
  stage.setPointerCapture(e.pointerId);
  points.set(e.pointerId, local(e));
  if (points.size === 1) { start = local(e); moved = dock.classList.contains('open'); }
  else moved = true;
  menu(false);
});
stage.addEventListener('pointermove', e => {
  const old = points.get(e.pointerId);
  if (!old) return;
  const now = local(e);
  const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
  points.set(e.pointerId, now);
  if (Math.hypot(now[0] - start[0], now[1] - start[1]) > 8) moved = true;
  if (!moved) return;
  stage.classList.add('dragging');
  x += (now[0] - old[0]) / (other ? 2 : 1);
  y += (now[1] - old[1]) / (other ? 2 : 1);
  if (other) {
    const before = Math.hypot(old[0] - other[0], old[1] - other[1]);
    const after = Math.hypot(now[0] - other[0], now[1] - other[1]);
    zoomAt((now[0] + other[0]) / 2, (now[1] + other[1]) / 2, s * after / (before || after));
  } else draw();
});
function release(e) {
  if (!points.delete(e.pointerId) || points.size) return;
  stage.classList.remove('dragging');
  if (!moved && e.type === 'pointerup') toggle(...local(e));
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('wheel', e => { e.preventDefault(); zoomAt(...local(e), s * Math.exp(-e.deltaY * .002)); }, { passive: false });
stage.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(stage.clientWidth / 2, stage.clientHeight / 2); }
});
addEventListener('resize', reset);

/* Action menu */
function menu(open) { dock.classList.toggle('open', open); fab.setAttribute('aria-expanded', open); }
fab.onclick = () => menu(!dock.classList.contains('open'));
addEventListener('keydown', e => { if (e.key === 'Escape') { menu(false); reset(); } });

let timer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}

/* Download: a button, so no address shows on hover. Named by date and time. */
$('download').onclick = async () => {
  menu(false);
  try {
    const res = await fetch('bca.png');
    if (!res.ok) throw 0;
    const url = URL.createObjectURL(await res.blob());
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.png`;
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Downloading ' + name);
  } catch { toast('Download failed. Check your connection.'); }
};
$('share').onclick = async () => {
  menu(false);
  try {
    if (navigator.share) return await navigator.share({ title: 'BCA Routine', url: location.origin });
    await navigator.clipboard.writeText(location.origin);
    toast('Link copied');
  } catch (e) { if (e.name !== 'AbortError') toast('Couldn’t share. Copy the address instead.'); }
};

img.onload = ready;
img.onerror = failed;
if (img.complete) img.naturalWidth ? ready() : failed();

/* Floating particles */
const sky = $('sky'), c = sky.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors = ['#ffffff', '#2563eb', '#ff3d8b', '#ff9f1a', '#7c4dff'];
let W, H, dots = [];
function seed() {
  const r = Math.min(devicePixelRatio, 2);
  W = innerWidth; H = innerHeight;
  sky.width = W * r; sky.height = H * r;
  c.setTransform(r, 0, 0, r, 0, 0);
  const count = Math.max(36, Math.min(90, W * H / 12000 | 0));
  dots = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * W, y: Math.random() * H, r: Math.random() * 3 + 1.5,
    v: Math.random() * .5 + .25, phase: Math.random() * 7, color: colors[i % colors.length]
  }));
}
function frame(t = 0) {
  c.clearRect(0, 0, W, H);
  c.globalAlpha = .55;
  c.shadowBlur = 10;
  for (const d of dots) {
    if (!still) d.y -= d.v;
    if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W; }
    c.fillStyle = c.shadowColor = d.color;
    c.beginPath();
    c.arc(d.x + Math.sin(t / 1400 + d.phase) * 16, d.y, d.r, 0, 7);
    c.fill();
  }
  if (!still) requestAnimationFrame(frame);
}
addEventListener('resize', () => { seed(); if (still) frame(); });
seed();
frame();

/* Offline support and automatic routine updates */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'routine-updated') { img.src = 'bca.png?t=' + Date.now(); toast('New routine loaded'); }
  });
  navigator.serviceWorker.startMessages();
  navigator.serviceWorker.register('sw.js');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetch('bca.png').catch(() => {}); });
}

/* Android app: suggested to everyone who can use the file, never inside the app itself */
const APK = 'https://github.com/sanchar303/bca-routine-app/releases/latest/download/BCA-Routine.apk';
const inApp = 'App' in window;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function hidePromo() {
  $('promo').hidden = true;
  // Stay quiet for a week. The + menu still offers the app.
  try { localStorage.setItem('promoUntil', Date.now() + 7 * 864e5); } catch {}
}
function getApp() {
  menu(false);
  hidePromo();
  // A button plus a temporary link: nothing shows on hover, and the file downloads at once.
  Object.assign(document.createElement('a'), { href: APK }).click();
  toast('Downloading. Open the file to install.');
}

if (!inApp && !apple) {
  $('appBtn').hidden = false;
  $('appBtn').onclick = $('promoGet').onclick = getApp;
  $('promoClose').onclick = hidePromo;
  let until = 0;
  try { until = Number(localStorage.getItem('promoUntil')); } catch {}
  if (Date.now() > until) setTimeout(() => $('promo').hidden = false, 1800);
}
