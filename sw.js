/* مهم: كلما رفعتِ تعديلًا على اللعبة، زيدي هذا الرقم. بدونه يبقى اللاعبون على النسخة القديمة. */
const VERSION = 1;

/* اسم المخزن يضم مسار اللعبة، حتى لا يختلط بمشاريعك الأخرى على العنوان نفسه */
const PREFIX = 'zill-mo-fi-makanah:' + new URL(self.registration.scope).pathname + ':';
const CACHE = PREFIX + VERSION;

/* كل ما تحتاجه اللعبة دون إنترنت. المسارات نسبية لتعمل داخل أي مستودع */
const FILES = [
  './', 'index.html', 'pwa.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png',
  'apple-touch-icon.png', 'favicon-32.png',
];

/* التثبيت: ننزّل الملفات كلها من الخادم مباشرة. إن فشل ملف واحد تبقى النسخة السابقة كما هي */
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  // لا ننتقل إلى النسخة الجديدة هنا، بل ننتظر ضغط زر «تحديث»
});

/* التفعيل: نحذف نسخ هذه اللعبة القديمة فقط */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => { if (e.data === 'apply-update') self.skipWaiting(); });

/* الجلب: من المخزن أولًا، ثم من الإنترنت لما ليس فيه */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const home = new URL(self.registration.scope).pathname;
  const isGame = e.request.mode === 'navigate' && (url.pathname === home || url.pathname === home + 'index.html');
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(isGame ? 'index.html' : e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
