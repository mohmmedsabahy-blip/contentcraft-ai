(() => {
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  let currentTool = null;
  let tools = [];

  /* ---------- الوضع الليلي ---------- */
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  setTheme(saved || (prefersLight ? 'light' : 'dark'));
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    $('#themeBtn').textContent = t === 'dark' ? '🌙' : '☀️';
    try { localStorage.setItem('theme', t); } catch {}
  }
  $('#themeBtn').addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

  /* ---------- قائمة الجوال ---------- */
  const menu = $('#menu'), menuBtn = $('#menuBtn');
  menuBtn.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  menu.addEventListener('click', (e) => { if (e.target.tagName === 'A') menu.classList.remove('open'); });

  $('#year').textContent = new Date().getFullYear();

  /* ---------- مثال كتابة في الواجهة ---------- */
  const demo = 'جربت تعلم البرمجة لمدة 30 يوماً، وهذه النتيجة';
  let di = 0;
  (function type() {
    $('#demoText').textContent = demo.slice(0, di++);
    if (di <= demo.length) setTimeout(type, 55);
  })();

  /* ---------- مساعدات ---------- */
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 1800);
  }
  function setStatus(el, msg, type = '') { el.textContent = msg; el.className = 'status ' + type; }

  /* ---------- تحميل الأدوات ---------- */
  async function init() {
    try {
      const res = await fetch('/api/tools');
      const data = await res.json();
      tools = data.tools;
      $('#tone').innerHTML = data.tones.map((t) => `<option>${t}</option>`).join('');
      $('#toolsGrid').innerHTML = tools.map((t) => `
        <button class="card" data-id="${t.id}" type="button">
          <div class="ic">${t.icon}</div>
          <h3>${t.title}</h3>
          <p>${t.desc}</p>
        </button>`).join('');
    } catch {
      $('#toolsGrid').innerHTML = '<p class="status err">تعذر تحميل الأدوات. تأكد من تشغيل الخادم.</p>';
    }
  }
  init();

  $('#toolsGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    currentTool = tools.find((t) => t.id === card.dataset.id);
    document.querySelectorAll('.card').forEach((c) => c.classList.toggle('active', c === card));
    $('#wsIcon').textContent = currentTool.icon;
    $('#wsTitle').textContent = currentTool.title;
    $('#wsDesc').textContent = currentTool.desc;
    $('#topic').placeholder = currentTool.placeholder;
    $('#results').innerHTML = '';
    setStatus($('#status'), '');
    $('#workspace').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('#topic').focus({ preventScroll: true }), 500);
  });

  /* ---------- التوليد ---------- */
  $('#genForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = $('#status'), btn = $('#genBtn');
    if (!currentTool) return setStatus(status, 'اختر أداة من قسم الأدوات أولاً.', 'err');
    btn.disabled = true;
    setStatus(status, 'جارٍ التوليد...');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: currentTool.id, topic: $('#topic').value, tone: $('#tone').value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'حدث خطأ.');
      renderResults(data.items);
      setStatus(status, `تم توليد ${data.items.length} نتيجة.`, 'ok');
    } catch (err) {
      setStatus(status, err.message, 'err');
    } finally {
      btn.disabled = false;
    }
  });

  function renderResults(items) {
    const box = $('#results');
    box.innerHTML = '';
    items.forEach((text) => {
      const row = document.createElement('div');
      row.className = 'result';
      const span = document.createElement('span');
      span.textContent = text; // textContent يمنع حقن HTML
      const b = document.createElement('button');
      b.className = 'copy-btn'; b.type = 'button'; b.textContent = 'نسخ';
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(text); toast('تم النسخ'); }
        catch { toast('تعذر النسخ، حدد النص يدوياً'); }
      });
      row.append(span, b);
      box.append(row);
    });
  }

  /* ---------- نموذج التواصل ---------- */
  $('#contactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, status = $('#cStatus');
    const body = Object.fromEntries(new FormData(form));
    setStatus(status, 'جارٍ الإرسال...');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'حدث خطأ.');
      form.reset();
      setStatus(status, 'تم إرسال رسالتك. شكراً لك!', 'ok');
    } catch (err) {
      setStatus(status, err.message, 'err');
    }
  });
})();