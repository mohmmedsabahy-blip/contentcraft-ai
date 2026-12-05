const mongoose = require('mongoose');
const mem = {}, models = {};
const live = () => mongoose.connection.readyState === 1;
const M = (n) => models[n] || (models[n] = mongoose.model(n, new mongoose.Schema({}, { strict: false, timestamps: true }), n));
const store = {
  async add(n, d) {
    if (live()) return (await M(n).create(d)).toObject();
    const o = { ...d, _id: Date.now() + Math.random().toString(36).slice(2, 6), createdAt: new Date() };
    (mem[n] = mem[n] || []).push(o); return o;
  },
  async list(n, uid, limit = 50) {
    if (live()) return M(n).find({ uid }).sort({ createdAt: -1 }).limit(limit).lean();
    return (mem[n] || []).filter((x) => x.uid === uid).reverse().slice(0, limit);
  },
  async del(n, uid, id) {
    if (live()) return M(n).deleteMany(id ? { uid, _id: id } : { uid });
    mem[n] = (mem[n] || []).filter((x) => !(x.uid === uid && (!id || String(x._id) === id)));
  },
  async count(n, uid) { return live() ? M(n).countDocuments({ uid }) : (mem[n] || []).filter((x) => x.uid === uid).length; },
};
const esc = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));

async function llm(msgs, system) {
  if (process.env.GEMINI_API_KEY) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }),
    });
    if (!r.ok) throw new Error('Gemini ' + r.status);
    return ((await r.json()).candidates?.[0]?.content?.parts || []).map((p) => p.text).join('');
  }
  if (process.env.OPENAI_API_KEY) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages: [{ role: 'system', content: system }, ...msgs] }),
    });
    if (!r.ok) throw new Error('OpenAI ' + r.status);
    return (await r.json()).choices?.[0]?.message?.content || '';
  }
  return null;
}

function logoSvgs(name, field, [c1, c2]) {
  const n = esc(name), f = esc(field), i = esc([...name.trim()][0] || 'C').toUpperCase();
  const fs = Math.round(Math.max(26, Math.min(56, 440 / Math.max(name.length, 1))));
  const w = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="400" fill="#fff"/>${b}</svg>`;
  const t = (y, s, fill, txt, wt = 800) => `<text x="200" y="${y}" text-anchor="middle" font-family="Cairo,Arial,sans-serif" font-size="${s}" font-weight="${wt}" fill="${fill}">${txt}</text>`;
  const cap = (y) => (f ? t(y, 20, '#777', f, 600) : '');
  return [
    w(`<circle cx="200" cy="150" r="85" fill="url(#g)"/>${t(185, 100, '#fff', i)}${t(300, fs, '#111', n)}${cap(335)}`),
    w(`<rect x="115" y="65" width="170" height="170" rx="40" fill="url(#g)"/>${t(180, 100, '#fff', i)}${t(300, fs, '#111', n)}${cap(335)}`),
    w(`<path d="M200 60 L300 100 V190 C300 250 250 290 200 310 C150 290 100 250 100 190 V100Z" fill="url(#g)"/>${t(210, 110, '#fff', i)}${t(355, fs * .8, '#111', n)}`),
    w(`<polygon points="200,60 285,110 285,205 200,255 115,205 115,110" fill="url(#g)"/>${t(185, 100, '#fff', i)}${t(315, fs, '#111', n)}${cap(350)}`),
    w(`${t(205, fs * 1.3, 'url(#g)', n, 900)}<rect x="110" y="235" width="180" height="8" rx="4" fill="url(#g)"/>${cap(285)}`),
    w(`<circle cx="200" cy="200" r="130" fill="none" stroke="url(#g)" stroke-width="14"/>${t(210, fs * .9, '#111', n)}${cap(250)}`),
  ];
}

module.exports = (app, limiter) => {
  const ok = (req, res, next) => {
    const uid = req.body?.uid || req.query.uid;
    if (!/^[\w-]{8,50}$/.test(uid || '')) return res.status(400).json({ error: 'معرّف غير صالح.' });
    req.uid = uid; next();
  };
  const ai = limiter(30, 60 * 1000);
  const h = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { console.error(e.message); res.status(500).json({ error: 'حدث خطأ في الخادم.' }); } };

  app.post('/api/users', ok, h(async (req, res) => {
    if (!(await store.count('users', req.uid))) await store.add('users', { uid: req.uid });
    res.json({ ok: true });
  }));

  app.get('/api/stats', ok, h(async (req, res) => {
    const out = {};
    for (const n of ['chat_history', 'images', 'logos', 'projects', 'prompts']) out[n] = await store.count(n, req.uid);
    res.json(out);
  }));

  /* ---- AI Chat ---- */
  app.get('/api/chat', ok, h(async (req, res) => res.json({ items: (await store.list('chat_history', req.uid, 100)).reverse() })));
  app.delete('/api/chat', ok, h(async (req, res) => { await store.del('chat_history', req.uid); res.json({ ok: true }); }));
  app.post('/api/chat', ok, ai, h(async (req, res) => {
    const text = String(req.body.message || '').trim().slice(0, 4000);
    if (!text) return res.status(400).json({ error: 'اكتب رسالة.' });
    const past = (await store.list('chat_history', req.uid, 12)).reverse().map((m) => ({ role: m.role, content: m.content }));
    await store.add('chat_history', { uid: req.uid, role: 'user', content: text });
    let reply = null;
    try { reply = await llm([...past, { role: 'user', content: text }], 'أنت مساعد ذكي ودود. أجب بنفس لغة المستخدم، وبالعربية افتراضياً، بإيجاز ووضوح.'); } catch (e) { console.error(e.message); }
    reply = reply || 'الذكاء الاصطناعي غير مفعّل بعد. أضف GEMINI_API_KEY أو OPENAI_API_KEY في ملف .env (أو في Environment على Render) ثم أعد التشغيل.';
    await store.add('chat_history', { uid: req.uid, role: 'assistant', content: reply });
    res.json({ reply });
  }));

  /* ---- AI Images ---- */
  const SIZES = ['1024x1024', '1536x1024', '1024x1536'];
  const placeholder = (p, size) => {
    const [w, hh] = size.split('x');
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="Arial" font-size="${Math.round(w / 20)}" fill="#fff">${esc(p.slice(0, 40))}</text></svg>`;
    return 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
  };
  app.get('/api/images', ok, h(async (req, res) => res.json({ items: await store.list('images', req.uid, 30) })));
  app.post('/api/image', ok, ai, h(async (req, res) => {
    const prompt = String(req.body.prompt || '').trim().slice(0, 1000);
    const size = SIZES.includes(req.body.size) ? req.body.size : SIZES[0];
    if (prompt.length < 3) return res.status(400).json({ error: 'اكتب وصفاً للصورة.' });
    let src = null;
    if (process.env.OPENAI_API_KEY) {
      const r = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1', prompt, size, n: 1 }),
      });
      if (!r.ok) return res.status(502).json({ error: 'فشل توليد الصورة من المزود. راجع المفتاح والرصيد.' });
      const b = (await r.json()).data?.[0]?.b64_json;
      if (b) src = 'data:image/png;base64,' + b;
    }
    const demo = !src;
    const item = await store.add('images', { uid: req.uid, prompt, size, src: src || placeholder(prompt, size) });
    res.json({ item, demo });
  }));

  /* ---- Logos ---- */
  app.get('/api/logos', ok, h(async (req, res) => res.json({ items: await store.list('logos', req.uid, 30) })));
  app.post('/api/logos', ok, ai, h(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 40), field = String(req.body.field || '').trim().slice(0, 60);
    const col = (req.body.colors || []).map(String).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
    if (!name) return res.status(400).json({ error: 'اكتب اسم المشروع.' });
    const colors = [col[0] || '#3b82f6', col[1] || '#8b5cf6'];
    let svgs = [];
    try {
      const r = await llm([{ role: 'user', content: `Design 3 different clean modern vector logos (SVG, viewBox 0 0 400 400, white background) for brand "${name}" in the field "${field}" using colors ${colors.join(' and ')}. Output only the 3 SVG codes separated by a line containing --- only.` }], 'You are a professional logo designer. Output only valid SVG code, no explanations.');
      if (r) svgs = r.split(/\n\s*-{3,}\s*\n/).map((s) => s.replace(/```(svg|xml)?/g, '').trim()).filter((s) => /^<svg[\s\S]*<\/svg>$/i.test(s) && !/<script|\son\w+=|javascript:/i.test(s)).slice(0, 3);
    } catch (e) { console.error(e.message); }
    svgs = [...svgs, ...logoSvgs(name, field, colors)];
    const items = [];
    for (const svg of svgs) items.push(await store.add('logos', { uid: req.uid, name, field, colors, svg }));
    res.json({ items });
  }));

  /* ---- Projects (Logo editor) ---- */
  app.get('/api/projects', ok, h(async (req, res) => res.json({ items: await store.list('projects', req.uid, 50) })));
  app.post('/api/projects', ok, h(async (req, res) => {
    const name = String(req.body.name || 'مشروع').slice(0, 60), data = req.body.data;
    if (!data || !Array.isArray(data.els)) return res.status(400).json({ error: 'بيانات غير صالحة.' });
    res.json({ item: await store.add('projects', { uid: req.uid, name, data }) });
  }));
  app.delete('/api/projects', ok, h(async (req, res) => { await store.del('projects', req.uid, String(req.query.id || '')); res.json({ ok: true }); }));

  /* ---- Saved generations (existing tools) ---- */
  app.post('/api/prompts', ok, h(async (req, res) => {
    const { tool, topic, items } = req.body;
    await store.add('prompts', { uid: req.uid, tool: String(tool || '').slice(0, 50), topic: String(topic || '').slice(0, 200), items: (items || []).slice(0, 20).map((s) => String(s).slice(0, 3000)) });
    res.json({ ok: true });
  }));
  app.get('/api/prompts', ok, h(async (req, res) => res.json({ items: await store.list('prompts', req.uid, 50) })));
};