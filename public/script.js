(() => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const uid = (() => { try { let u = localStorage.getItem('uid'); if (!u) { u = crypto.randomUUID(); localStorage.setItem('uid', u); } return u; } catch { return 'guest-' + Date.now(); } })();
  const j = (r) => r.json().then((d) => { if (!r.ok) throw new Error(d.error || 'حدث خطأ.'); return d; });
  const q = (u) => u + (u.includes('?') ? '&' : '?') + 'uid=' + uid;
  window.API = {
    get: (u) => fetch(q(u)).then(j),
    post: (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, ...b }) }).then(j),
    del: (u) => fetch(q(u), { method: 'DELETE' }).then(j),
  };
  const { get, post, del } = window.API;
  const status = (el, m, t = '') => { el.textContent = m; el.className = 'status ' + t; };
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 1800); };
  const dataSvg = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);

  /* الوضع الليلي (افتراضي) */
  const setTheme = (t) => { root.dataset.theme = t; $('#themeBtn').textContent = t === 'dark' ? '🌙 الوضع الليلي' : '☀️ الوضع النهاري'; try { localStorage.setItem('theme', t); } catch {} };
  setTheme((() => { try { return localStorage.getItem('theme'); } catch { return null; } })() || 'dark');
  $('#themeBtn').onclick = () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
  $('#year').textContent = new Date().getFullYear();
  post('/api/users', {}).catch(() => {});

  /* التنقل */
  const titles = { dashboard: 'لوحة التحكم', tools: 'أدوات المحتوى', ai: 'الذكاء الاصطناعي', logo: 'مولد الشعارات', contact: 'تواصل معنا' };
  function show(v) {
    $$('.view').forEach((s) => (s.hidden = s.id !== 'v-' + v));
    $$('.nav[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    $('#vt').textContent = titles[v]; $('#side').classList.remove('open');
    if (v === 'dashboard') stats(); if (v === 'ai') { loadChat(); loadGallery(); }
  }
  $$('[data-v]').forEach((b) => (b.onclick = () => show(b.dataset.v)));
  $$('[data-go]').forEach((b) => (b.onclick = () => { show(b.dataset.go); if (b.dataset.tab) tab(b.dataset.tab); }));
  async function stats() {
    try { const s = await get('/api/stats'); ['chat_history:chat', 'images:images', 'logos:logos', 'projects:projects', 'prompts:prompts'].forEach((p) => { const [k, id] = p.split(':'); $('#st-' + id).textContent = s[k] || 0; }); } catch {}
  }
  const tab = (t) => { $$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); $('#t-chat').hidden = t !== 'chat'; $('#t-image').hidden = t !== 'image'; };
  $$('.tab').forEach((b) => (b.onclick = () => tab(b.dataset.t)));

  /* الأدوات الحالية */
  let tools = [], cur = null;
  (async () => {
    try {
      const d = await fetch('/api/tools').then(j); tools = d.tools;
      $('#tone').innerHTML = d.tones.map((t) => `<option>${t}</option>`).join('');
      $('#toolsGrid').innerHTML = tools.map((t) => `<button class="card" data-id="${t.id}" type="button"><div class="ic">${t.icon}</div><h3>${t.title}</h3><p>${t.desc}</p></button>`).join('');
    } catch { $('#toolsGrid').innerHTML = '<p class="status err">تعذر تحميل الأدوات.</p>'; }
  })();
  $('#toolsGrid').onclick = (e) => {
    const c = e.target.closest('.card'); if (!c) return;
    cur = tools.find((t) => t.id === c.dataset.id);
    $$('#toolsGrid .card').forEach((x) => x.classList.toggle('active', x === c));
    $('#wsIcon').textContent = cur.icon; $('#wsTitle').textContent = cur.title; $('#wsDesc').textContent = cur.desc;
    $('#topic').placeholder = cur.placeholder; $('#results').innerHTML = ''; status($('#status'), '');
    $('#workspace').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => $('#topic').focus({ preventScroll: true }), 400);
  };
  $('#genForm').onsubmit = async (e) => {
    e.preventDefault(); const st = $('#status'), b = $('#genBtn');
    if (!cur) return status(st, 'اختر أداة أولاً.', 'err');
    b.disabled = true; status(st, 'جارٍ التوليد...');
    try {
      const d = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: cur.id, topic: $('#topic').value, tone: $('#tone').value }) }).then(j);
      const box = $('#results'); box.innerHTML = '';
      d.items.forEach((text) => {
        const r = document.createElement('div'); r.className = 'result';
        const s = document.createElement('span'); s.textContent = text;
        const c = document.createElement('button'); c.className = 'copy-btn'; c.type = 'button'; c.textContent = 'نسخ';
        c.onclick = async () => { try { await navigator.clipboard.writeText(text); toast('تم النسخ'); } catch { toast('تعذر النسخ'); } };
        r.append(s, c); box.append(r);
      });
      status(st, `تم توليد ${d.items.length} نتيجة.`, 'ok');
      post('/api/prompts', { tool: cur.id, topic: $('#topic').value, items: d.items }).catch(() => {});
    } catch (err) { status(st, err.message, 'err'); } finally { b.disabled = false; }
  };

  /* AI Chat */
  const msgs = $('#msgs'); let chatLoaded = false;
  const addMsg = (cls, text) => { const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = text; msgs.append(d); msgs.scrollTop = msgs.scrollHeight; return d; };
  async function loadChat() {
    if (chatLoaded) return; chatLoaded = true; msgs.innerHTML = '';
    try { const { items } = await get('/api/chat'); if (!items.length) addMsg('bot', 'مرحباً! كيف أساعدك اليوم؟'); items.forEach((m) => addMsg(m.role === 'user' ? 'user' : 'bot', m.content)); } catch { addMsg('bot', 'مرحباً! كيف أساعدك اليوم؟'); }
  }
  $('#chatForm').onsubmit = async (e) => {
    e.preventDefault(); const inp = $('#chatIn'), text = inp.value.trim(); if (!text) return;
    inp.value = ''; addMsg('user', text);
    const t = addMsg('bot typing', ''); t.innerHTML = '<i></i><i></i><i></i>';
    try { const { reply } = await post('/api/chat', { message: text }); t.className = 'msg bot'; t.textContent = reply; }
    catch (err) { t.className = 'msg bot'; t.textContent = err.message; }
    msgs.scrollTop = msgs.scrollHeight;
  };
  $('#chatIn').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } };
  $('#chatClear').onclick = async () => { try { await del('/api/chat'); msgs.innerHTML = ''; addMsg('bot', 'تم مسح السجل. كيف أساعدك؟'); } catch (e) { toast(e.message); } };

  /* AI Image Generator */
  const imgCard = (it) => {
    const d = document.createElement('div'); d.className = 'img-card';
    const im = new Image(); im.src = it.src; im.alt = it.prompt; im.loading = 'lazy';
    const a = document.createElement('a'); a.className = 'btn primary sm'; a.textContent = '⬇ تحميل'; a.href = it.src; a.download = 'image-' + Date.now() + (it.src.startsWith('data:image/svg') ? '.svg' : '.png');
    d.append(im, a); return d;
  };
  async function loadGallery() { try { const { items } = await get('/api/images'); $('#gallery').replaceChildren(...items.map(imgCard)); } catch {} }
  $('#imgForm').onsubmit = async (e) => {
    e.preventDefault(); const st = $('#imgStatus'), b = $('#imgBtn'); b.disabled = true; status(st, 'جارٍ توليد الصورة... قد يستغرق دقيقة');
    try {
      const { item, demo } = await post('/api/image', { prompt: $('#imgPrompt').value, size: $('#imgSize').value });
      $('#gallery').prepend(imgCard(item));
      status(st, demo ? 'صورة تجريبية: فعّل OPENAI_API_KEY للحصول على صور حقيقية.' : 'تم توليد الصورة وحفظها.', demo ? '' : 'ok');
    } catch (err) { status(st, err.message, 'err'); } finally { b.disabled = false; }
  };

  /* مولد الشعارات */
  const lmode = (m) => { $('#logoHome').hidden = m !== 'home'; $('#logoAI').hidden = m !== 'ai'; $('#logoEditor').hidden = m !== 'editor'; if (m === 'editor') window.editorRefresh?.(); };
  $$('[data-lm]').forEach((b) => (b.onclick = () => lmode(b.dataset.lm)));
  $$('[data-back]').forEach((b) => (b.onclick = () => lmode('home')));
  $('#lForm').onsubmit = async (e) => {
    e.preventDefault(); const st = $('#lStatus'), b = $('#lBtn'); b.disabled = true; status(st, 'جارٍ إنشاء الشعارات...');
    try {
      const { items } = await post('/api/logos', { name: $('#lname').value, field: $('#lfield').value, colors: [$('#lc1').value, $('#lc2').value] });
      $('#logoRes').replaceChildren(...items.map((it) => {
        const d = document.createElement('div'); d.className = 'img-card';
        const im = new Image(); im.src = dataSvg(it.svg); im.alt = it.name;
        const r = document.createElement('div'); r.className = 'row';
        const a = document.createElement('a'); a.className = 'btn primary sm'; a.textContent = 'SVG'; a.href = im.src; a.download = 'logo.svg';
        const ed = document.createElement('button'); ed.className = 'btn ghost sm'; ed.type = 'button'; ed.textContent = '✏️ تعديل';
        ed.onclick = () => { lmode('editor'); window.editorAddImage?.(im.src); };
        r.append(a, ed); d.append(im, r); return d;
      }));
      status(st, `تم إنشاء ${items.length} شعارات.`, 'ok');
    } catch (err) { status(st, err.message, 'err'); } finally { b.disabled = false; }
  };

  /* التواصل */
  $('#contactForm').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target, st = $('#cStatus'); status(st, 'جارٍ الإرسال...');
    try { await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }).then(j); f.reset(); status(st, 'تم إرسال رسالتك. شكراً لك!', 'ok'); }
    catch (err) { status(st, err.message, 'err'); }
  };
  show('dashboard');
})();