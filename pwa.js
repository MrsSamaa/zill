/* التثبيت والتحديث والعمل دون إنترنت. منفصل عن كود اللعبة، ولو حُذف هذا الملف تبقى اللعبة تعمل. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const secure = 'serviceWorker' in navigator && isSecureContext && location.protocol.startsWith('http');

/* ═════ ١. إضافة اللعبة إلى الجوال ═════ */
const ua = navigator.userAgent;
const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);
const button = $('install'), sheet = $('installSheet'), note = $('installNote');
let nativePrompt = null;

const embedded = window.self !== window.top;          // داخل إطار صفحة أخرى لا يمكن التثبيت
button.hidden = standalone || embedded || !location.protocol.startsWith('http');

addEventListener('beforeinstallprompt', e => { e.preventDefault(); nativePrompt = e; });
/* هذا الحدث يرسله المتصفح بعد إتمام التثبيت، وهو الدليل الوحيد الذي نعتمد عليه */
addEventListener('appinstalled', () => { nativePrompt = null; button.hidden = true; if (sheet.open) sheet.close(); say('أُضيفت اللعبة إلى جهازك.'); });

function openSheet(kind) {
  sheet.querySelectorAll('[data-for]').forEach(el => { el.hidden = el.dataset.for !== kind; });
  note.textContent = '';
  sheet.showModal();
}
button.addEventListener('click', async () => {
  if (!nativePrompt) return openSheet(iPhone ? 'iphone' : android ? 'android' : 'other');
  const p = nativePrompt;
  nativePrompt = null;                                  // يصلح الطلب لمرة واحدة فقط
  try { await p.prompt(); await p.userChoice; }         // موافقتها لا تعني اكتمال التثبيت، فلا نعلن شيئًا هنا
  catch { openSheet(android ? 'android' : 'other'); }
});
$('installClose').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
$('copyLink').addEventListener('click', async () => {
  const link = new URL('./', location.href).href;
  try { await navigator.clipboard.writeText(link); note.textContent = 'نُسخ الرابط.'; }
  catch { note.textContent = link; }                    // إن منع المتصفح النسخ، نعرض الرابط لنسخه يدويًا
});

/* ═════ ٢. شريط الإشعار: يظهر خارج المراحل فقط، حتى لا يقاطع اللعب ═════ */
const bar = $('notice'), text = $('noticeText'), apply = $('noticeApply'), later = $('noticeLater');
let message = null, sayTimer = 0;
const inLevel = () => !$('room').hidden && !$('head').hidden;
function draw() {
  const on = !!message && !inLevel();
  bar.hidden = !on;
  document.documentElement.classList.toggle('has-notice', on);
  if (on && text.textContent !== message.text) text.textContent = message.text;
  apply.hidden = !message?.update;
}
function say(t) {
  if (message?.update) return;
  message = { text: t }; draw();
  clearTimeout(sayTimer); sayTimer = setTimeout(() => { if (!message?.update) { message = null; draw(); } }, 8000);
}
const screens = new MutationObserver(draw);
for (const id of ['room', 'head']) screens.observe($(id), { attributes: true, attributeFilter: ['hidden'] });

/* ═════ ٣. التخزين والتحديث ═════ */
if (!secure || embedded) return;
let waiting = null, applying = false;
later.addEventListener('click', () => { message = null; draw(); });
apply.addEventListener('click', () => {
  if (!waiting) return;
  applying = true; apply.disabled = true; text.textContent = 'جارٍ التحديث…';
  waiting.postMessage('apply-update');
});
/* نعيد التحميل فقط إن ضغطت اللاعبة زر التحديث في هذه الصفحة */
navigator.serviceWorker.addEventListener('controllerchange', () => { if (applying) { applying = false; location.reload(); } });

function offer(worker) {
  if (!worker || !navigator.serviceWorker.controller) return;   // أول تحميل ليس تحديثًا
  waiting = worker; apply.disabled = false;
  message = { text: 'تحديث جديد متوفر', update: true }; draw();
}
addEventListener('load', async () => {
  let reg;
  try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }); }
  catch { return; }                                     // تبقى اللعبة قابلة للعب مع الإنترنت
  offer(reg.waiting);
  const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(reg.waiting); });
  watch(reg.installing);
  reg.addEventListener('updatefound', () => watch(reg.installing));
  /* نبحث عن تحديث عند العودة إلى اللعبة، وكل ساعة إن بقيت مفتوحة */
  let last = Date.now();
  const check = () => { if (navigator.onLine && Date.now() - last > 60000) { last = Date.now(); reg.update().catch(() => {}); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('online', check);
  setInterval(check, 3600000);
});
})();
