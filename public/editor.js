(() => {
  const $ = (s) => document.querySelector(s), svg = $('#cv'), W = 600;
  let els = [], sel = null, bg = '#ffffff', n = 0, drag = null;
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const bb = (e) => (e.type === 'text' ? { w: Math.max(e.size, e.size * [...e.text].length * 0.62), h: e.size * 1.3 } : { w: e.w, h: e.h });
  const star = (e) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = (e.w / 2) * (i % 2 ? 0.45 : 1); p += (e.x + d * Math.cos(a)).toFixed(1) + ',' + (e.y + d * Math.sin(a)).toFixed(1) + ' '; } return p; };
  const shape = (e) => {
    const f = e.fill, x = e.x, y = e.y, w = e.w, h = e.h;
    if (e.type === 'text') return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Cairo,Arial,sans-serif" font-weight="800" font-size="${e.size}" fill="${f}">${esc(e.text)}</text>`;
    if (e.type === 'rect') return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="14" fill="${f}"/>`;
    if (e.type === 'circle') return `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}" fill="${f}"/>`;
    if (e.type === 'tri') return `<polygon points="${x},${y - h / 2} ${x + w / 2},${y + h / 2} ${x - w / 2},${y + h / 2}" fill="${f}"/>`;
    if (e.type === 'star') return `<polygon points="${star(e)}" fill="${f}"/>`;
    return `<image x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" href="${e.href}" preserveAspectRatio="xMidYMid meet"/>`;
  };
  const out = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}"><rect width="${W}" height="${W}" fill="${bg}"/>${els.map(shape).join('')}</svg>`;
  const cur = () => els.find((e) => e.id === sel);

  function render() {
    const s = cur(); let box = '';
    if (s) { const b = bb(s); box = `<rect x="${s.x - b.w / 2 - 4}" y="${s.y - b.h / 2 - 4}" width="${b.w + 8}" height="${b.h + 8}" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-dasharray="6" pointer-events="none"/>`; }
    svg.innerHTML = `<rect width="${W}" height="${W}" fill="${bg}"/>` + els.map((e) => `<g data-id="${e.id}" style="cursor:move">${shape(e)}</g>`).join('') + box;
    $('#pp').hidden = !s; if (!s) return;
    $('#pFill').value = /^#[0-9a-f]{6}$/i.test(s.fill || '') ? s.fill : '#000000';
    $('#pText').hidden = s.type !== 'text'; $('#pText').value = s.text || '';
    $('#pSize').value = s.type === 'text' ? s.size : s.w;
  }
  const add = (o) => { const e = { id: ++n, x: 300, y: 300, fill: '#3b82f6', ...o }; els.push(e); sel = e.id; render(); };

  document.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => {
    const t = b.dataset.add;
    add(t === 'text' ? { type: 'text', text: 'نص جديد', size: 56, fill: '#111111' } : { type: t, w: t === 'rect' ? 220 : 160, h: t === 'rect' ? 130 : 160 });
  }));
  document.querySelectorAll('[data-icon]').forEach((b) => (b.onclick = () => add({ type: 'text', text: b.dataset.icon, size: 110, fill: '#000000' })));
  $('#upImg').onchange = (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return alert('الحد الأقصى للصورة 2 ميغابايت');
    const r = new FileReader(); r.onload = () => add({ type: 'img', href: r.result, w: 240, h: 240 }); r.readAsDataURL(f); ev.target.value = '';
  };
  window.editorAddImage = (href) => add({ type: 'img', href, w: 320, h: 320 });

  /* السحب والإفلات */
  const pt = (ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  svg.addEventListener('pointerdown', (ev) => {
    const g = ev.target.closest('[data-id]'); sel = g ? +g.dataset.id : null;
    if (g) { const e = cur(), p = pt(ev); drag = { e, dx: p.x - e.x, dy: p.y - e.y }; svg.setPointerCapture(ev.pointerId); }
    render();
  });
  svg.addEventListener('pointermove', (ev) => { if (!drag) return; const p = pt(ev); drag.e.x = Math.round(p.x - drag.dx); drag.e.y = Math.round(p.y - drag.dy); render(); });
  svg.addEventListener('pointerup', () => { drag = null; });

  /* الخصائص */
  $('#pFill').oninput = (e) => { const s = cur(); if (s) { s.fill = e.target.value; render(); } };
  $('#pText').oninput = (e) => { const s = cur(); if (s) { s.text = e.target.value; render(); } };
  $('#pSize').oninput = (e) => { const s = cur(); if (!s) return; const v = +e.target.value; if (s.type === 'text') s.size = v; else { s.h = Math.round((s.h / s.w) * v); s.w = v; } render(); };
  $('#bgc').oninput = (e) => { bg = e.target.value; render(); };
  $('#pDel').onclick = () => { els = els.filter((e) => e.id !== sel); sel = null; render(); };
  $('#pFront').onclick = () => { const s = cur(); if (s) { els = [...els.filter((e) => e !== s), s]; render(); } };
  $('#pBack').onclick = () => { const s = cur(); if (s) { els = [s, ...els.filter((e) => e !== s)]; render(); } };
  document.addEventListener('keydown', (e) => { if (e.key === 'Delete' && sel && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) $('#pDel').click(); });

  /* التصدير */
  const dl = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); };
  const png = (cb) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = W * 2; c.getContext('2d').drawImage(im, 0, 0, W * 2, W * 2); cb(c.toDataURL('image/png')); };
    im.onerror = () => alert('تعذر التصدير'); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out());
  };
  $('#exPng').onclick = () => png((u) => dl(u, 'logo.png'));
  $('#exSvg').onclick = () => dl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out()), 'logo.svg');
  $('#exPdf').onclick = () => png((u) => {
    if (!window.jspdf) return alert('تعذر تحميل مكتبة PDF، تأكد من الاتصال بالإنترنت.');
    const pdf = new window.jspdf.jsPDF({ unit: 'px', format: [W, W] }); pdf.addImage(u, 'PNG', 0, 0, W, W); pdf.save('logo.pdf');
  });

  /* حفظ المشاريع */
  async function refresh() {
    try {
      const { items } = await window.API.get('/api/projects'), s = $('#pList');
      s.innerHTML = '<option value="">مشاريعي المحفوظة</option>';
      items.forEach((p) => { const o = document.createElement('option'); o.value = p._id; o.textContent = p.name; o._d = p.data; s.append(o); });
    } catch {}
  }
  window.editorRefresh = refresh;
  $('#pList').onchange = (ev) => {
    const o = ev.target.selectedOptions[0]; if (!o._d) return;
    els = o._d.els || []; bg = o._d.bg || '#ffffff'; n = Math.max(0, ...els.map((e) => e.id)); sel = null; $('#bgc').value = bg; render();
  };
  $('#pSave').onclick = async () => {
    const name = prompt('اسم المشروع:', 'شعار جديد'); if (!name) return;
    try { await window.API.post('/api/projects', { name, data: { els, bg } }); refresh(); alert('تم حفظ المشروع'); } catch (e) { alert(e.message); }
  };
  render();
})();