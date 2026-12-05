require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');

/* ---------- قاعدة البيانات (اختيارية) ---------- */
const Message = mongoose.model('Message', new mongoose.Schema({
  name: String,
  email: String,
  message: String,
  date: { type: Date, default: Date.now },
}));

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('تم الاتصال بقاعدة البيانات'))
    .catch((e) => console.error('خطأ في قاعدة البيانات:', e.message));
}

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));      // ← السطر 25 (الجديد)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'public')));   // ← السطر 32
require('./routes')(app, limiter);                          // ← السطر 33 (جديد)
/* ---------- محدد معدل الطلبات (بسيط، في الذاكرة) ---------- */
function limiter(max, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const recent = (hits.get(req.ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ error: 'طلبات كثيرة. انتظر دقيقة ثم حاول مجدداً.' });
    }
    recent.push(now);
    hits.set(req.ip, recent);
    next();
  };
}

/* ---------- تعريف الأدوات ---------- */
const TOOLS = [
  {
    id: 'youtube-titles', icon: '🎬', title: 'مولد عناوين يوتيوب',
    desc: 'عناوين جذابة تزيد نسبة النقر على فيديوهاتك.',
    placeholder: 'مثال: تعلم البرمجة للمبتدئين',
    ask: 'اكتب 8 عناوين يوتيوب جذابة ومحسّنة للبحث (SEO) لا يتجاوز كل عنوان 70 حرفاً.',
    fallback: (t) => [
      `كيف تتقن ${t} في 10 دقائق فقط`,
      `${t}: 7 أخطاء يرتكبها المبتدئون`,
      `الدليل الكامل لـ ${t} من الصفر إلى الاحتراف`,
      `جربت ${t} لمدة 30 يوماً، وهذه النتيجة`,
      `أسرار ${t} التي لا يخبرك بها أحد`,
      `${t} بدون تعقيد: خطوات عملية للنجاح`,
      `لماذا يفشل أغلب الناس في ${t}؟`,
      `أفضل 5 نصائح في ${t} لعام 2026`,
    ],
  },
  {
    id: 'youtube-description', icon: '📝', title: 'مولد وصف فيديو يوتيوب',
    desc: 'وصف منظم بكلمات مفتاحية وفصول ودعوة للاشتراك.',
    placeholder: 'مثال: مراجعة هاتف جديد',
    ask: 'اكتب وصف فيديو يوتيوب كاملاً: جملتان جذابتان في البداية، ملخص نقاط الفيديو، فصول زمنية مقترحة، دعوة للاشتراك، ثم 5 هاشتاغات.',
    fallback: (t) => [
      `في هذا الفيديو نتحدث عن ${t} بالتفصيل وبأسلوب بسيط، ونشارك أهم ما تحتاج معرفته.\n\nما ستتعلمه:\n• أساسيات ${t}\n• أخطاء شائعة وكيف تتجنبها\n• نصائح عملية تطبقها اليوم\n\nالفصول:\n00:00 المقدمة\n01:30 الأساسيات\n05:00 التطبيق العملي\n09:00 الخلاصة\n\nإذا أعجبك الفيديو، اشترك في القناة وفعّل الجرس.\n\n#${t.replace(/\s+/g, '_')} #نصائح #تعلم #يوتيوب #محتوى`,
    ],
  },
  {
    id: 'hashtags', icon: '#️⃣', title: 'مولد هاشتاغات',
    desc: 'هاشتاغات مناسبة لموضوعك لزيادة الوصول.',
    placeholder: 'مثال: السفر إلى تركيا',
    ask: 'اكتب 3 مجموعات هاشتاغات (كل مجموعة 10 هاشتاغات) مناسبة للموضوع: واحدة شائعة، واحدة متخصصة، واحدة مختلطة. اجعل كل مجموعة نتيجة منفصلة.',
    fallback: (t) => {
      const tag = t.replace(/\s+/g, '_');
      return [
        `#${tag} #${tag}_tips #${tag}_ideas #محتوى #نصائح #تعلم #ترند #مشاهدة #فيديو #ابداع`,
        `#${tag}_للمبتدئين #دليل_${tag} #شرح_${tag} #اسرار_${tag} #${tag}_خطوة_بخطوة #احتراف #مجتمع_المبدعين #صناع_المحتوى #تطوير_الذات #فائدة`,
        `#${tag} #viral #explore #reels #shorts #contentcreator #howto #tips #learn #trending`,
      ];
    },
  },
  {
    id: 'content-ideas', icon: '💡', title: 'مولد أفكار محتوى',
    desc: 'أفكار جديدة لا تنفد لقناتك وصفحاتك.',
    placeholder: 'مثال: اللياقة البدنية في المنزل',
    ask: 'اقترح 10 أفكار محتوى مبتكرة، كل فكرة بعنوان وجملة توضح الفكرة.',
    fallback: (t) => [
      `سلسلة "${t} في 30 يوماً": وثّق تقدمك يومياً.`,
      `أخطاء شائعة في ${t} وكيف تصلحها.`,
      `مقارنة بين طريقتين مختلفتين في ${t}.`,
      `سؤال وجواب: أجب عن أكثر أسئلة المتابعين حول ${t}.`,
      `قصة نجاح أو فشل شخصية مع ${t}.`,
      `أدوات مجانية تسهّل ${t}.`,
      `تحدٍّ مع أحد الأصدقاء في ${t}.`,
      `خرافات منتشرة عن ${t} وحقيقتها.`,
      `ما وراء الكواليس: كيف أعمل على ${t} يومياً.`,
      `قائمة مختصرة: 5 أشياء تمنيت معرفتها قبل البدء في ${t}.`,
    ],
  },
  {
    id: 'channel-names', icon: '📺', title: 'مولد أسماء قنوات يوتيوب',
    desc: 'أسماء قصيرة وسهلة التذكر لقناتك.',
    placeholder: 'مثال: طبخ وصفات سريعة',
    ask: 'اقترح 12 اسماً لقناة يوتيوب، قصيرة وسهلة النطق، مع تنويع بين العربي والإنجليزي، وكل اسم في نتيجة مستقلة بدون شرح.',
    fallback: (t) => [`${t} برو`, `عالم ${t}`, `${t} هب`, `أكاديمية ${t}`, `ستوديو ${t}`, `${t} تيوب`, `بيت ${t}`, `${t} لاب`, `نبض ${t}`, `${t} زون`],
  },
  {
    id: 'brand-names', icon: '🏷️', title: 'مولد أسماء العلامات التجارية',
    desc: 'أسماء مميزة وفريدة لعلامتك أو مشروعك.',
    placeholder: 'مثال: متجر ملابس رياضية',
    ask: 'اقترح 12 اسماً لعلامة تجارية، قصيرة وفريدة وسهلة الكتابة، وكل اسم في نتيجة مستقلة مع وصف من 6 كلمات.',
    fallback: (t) => [`نوفا ${t}`, `${t}ورك`, `أوربت ${t}`, `ليفل ${t}`, `بريما ${t}`, `${t}ولي`, `ذروة ${t}`, `${t} كرافت`, `لمسة ${t}`, `${t} نيكست`],
  },
  {
    id: 'ai-prompts', icon: '🤖', title: 'مولد برومبتات الذكاء الاصطناعي',
    desc: 'برومبتات دقيقة تعطيك نتائج أفضل من ChatGPT.',
    placeholder: 'مثال: كتابة خطة محتوى شهرية',
    ask: 'اكتب 5 برومبتات احترافية جاهزة للنسخ لأدوات الذكاء الاصطناعي حول الموضوع، كل برومبت يحدد الدور والمهمة والسياق وشكل المخرجات.',
    fallback: (t) => [
      `اعمل كخبير متخصص في ${t}. اشرح لي الموضوع للمبتدئين في 5 نقاط واضحة مع مثال لكل نقطة.`,
      `أريد خطة عملية للتعلم في ${t} خلال 30 يوماً. قسّمها أسبوعياً مع مهام يومية قصيرة ومقاييس للنجاح.`,
      `اكتب لي 10 أفكار إبداعية عن ${t} مناسبة لمنصات التواصل، وأضف لكل فكرة عنواناً جذاباً.`,
      `حلل أكثر 5 أخطاء شيوعاً في ${t} وقدم حلاً مختصراً لكل خطأ على شكل جدول.`,
      `تصرف كمدرب محترف. اطرح عليّ 5 أسئلة لتحديد مستواي في ${t}، ثم اقترح الخطوة التالية.`,
    ],
  },
  {
    id: 'facebook-posts', icon: '📘', title: 'مولد منشورات فيسبوك',
    desc: 'منشورات تتفاعل معها الجماهير وتزيد المشاركات.',
    placeholder: 'مثال: إطلاق دورة تصميم جديدة',
    ask: 'اكتب 3 منشورات فيسبوك مختلفة (قصصي، تعليمي، تفاعلي بسؤال) مع إيموجي مناسب ودعوة لاتخاذ إجراء.',
    fallback: (t) => [
      `هل فكرت يوماً في ${t}؟ 🤔\n\nبدأت أنا بخطوة صغيرة، والنتيجة فاجأتني! اليوم أشارككم أهم ما تعلمته.\n\n👇 اكتب لي في التعليقات: ما أكبر تحدٍّ تواجهه؟`,
      `3 نصائح سريعة عن ${t}:\n\n1️⃣ ابدأ بهدف واضح\n2️⃣ كن مستمراً حتى لو كانت الخطوات صغيرة\n3️⃣ قِس نتائجك أسبوعياً\n\nشارك المنشور مع من يحتاجه 💙`,
      `سؤال اليوم: ما رأيك في ${t}؟\n\nأ) مهم جداً\nب) مفيد أحياناً\nج) لم أجربه بعد\n\nصوّتوا في التعليقات 👇`,
    ],
  },
  {
    id: 'instagram-posts', icon: '📸', title: 'مولد منشورات إنستغرام',
    desc: 'تعليقات جذابة مع إيموجي وهاشتاغات جاهزة.',
    placeholder: 'مثال: صور رحلتي إلى الجبال',
    ask: 'اكتب 3 تعليقات (Captions) لإنستغرام بأسلوب مختلف: ملهم، مرح، ومعلوماتي. أضف إيموجي و5 هاشتاغات لكل تعليق.',
    fallback: (t) => [
      `${t} ✨\nأحياناً أصغر اللحظات تصنع أجمل الذكريات.\n\n#${t.replace(/\s+/g, '_')} #لحظات #الهام #يوميات #ابداع`,
      `من قال إن ${t} صعب؟ 😎\nجرّب وستعرف بنفسك!\n\n#${t.replace(/\s+/g, '_')} #تحدي #مرح #ترند #ستايل`,
      `معلومة اليوم عن ${t} 📌\nاحفظ المنشور لترجع إليه لاحقاً.\n\n#${t.replace(/\s+/g, '_')} #معلومة #تعلم #نصائح #محتوى_مفيد`,
    ],
  },
  {
    id: 'tiktok-ideas', icon: '🎵', title: 'مولد أفكار تيك توك',
    desc: 'أفكار فيديوهات قصيرة بخطاف قوي في أول 3 ثوانٍ.',
    placeholder: 'مثال: نصائح الدراسة',
    ask: 'اقترح 8 أفكار فيديوهات تيك توك قصيرة، لكل فكرة: جملة افتتاحية (Hook) لأول 3 ثوانٍ، وصف المشهد، وجملة ختامية.',
    fallback: (t) => [
      `Hook: "توقف! أنت تفعل ${t} بطريقة خاطئة."\nالمشهد: اعرض الخطأ ثم الطريقة الصحيحة.\nالختام: تابعني للمزيد.`,
      `Hook: "3 أشياء لو عرفتها عن ${t} ستندم أنك تأخرت."\nالمشهد: ثلاث نقاط سريعة بنص على الشاشة.`,
      `Hook: "جربت ${t} لمدة يوم كامل."\nالمشهد: لقطات سريعة خلال اليوم ونتيجة في النهاية.`,
      `Hook: "هذا ما لا يقوله لك أحد عن ${t}."\nالمشهد: كشف معلومة غير متوقعة بنبرة هادئة.`,
      `Hook: "قبل وبعد: ${t}."\nالمشهد: مقارنة سريعة بين بداية الرحلة والنتيجة.`,
      `Hook: "رد على تعليق: كيف أبدأ في ${t}؟"\nالمشهد: أجب مباشرة بخطوتين بسيطتين.`,
    ],
  },
];

const TONES = ['احترافية', 'ودّية', 'مرحة', 'ملهمة', 'رسمية'];

app.get('/api/tools', (req, res) => {
  res.json({
    tones: TONES,
    tools: TOOLS.map(({ id, icon, title, desc, placeholder }) => ({ id, icon, title, desc, placeholder })),
  });
});

app.get('/api/health', (req, res) => res.json({ ok: true, ai: Boolean(process.env.OPENAI_API_KEY) }));

/* ---------- توليد المحتوى ---------- */
async function generateWithAI(tool, topic, tone) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0.9,
      messages: [
        { role: 'system', content: 'أنت خبير محتوى عربي لمنصات التواصل. اكتب بالعربية الفصحى المبسطة ما لم يُطلب غير ذلك.' },
        {
          role: 'user',
          content: `${tool.ask}\nالموضوع: ${topic}\nالنبرة: ${tone}\nافصل بين كل نتيجة بسطر يحتوي على --- فقط، ولا تستخدم ترقيماً ولا مقدمات.`,
        },
      ],
    }),
  });
  if (!r.ok) throw new Error(`AI provider error ${r.status}`);
  const data = await r.json();
  const text = (data.choices?.[0]?.message?.content || '').trim();
  return text.split(/\n\s*-{3,}\s*\n/).map((s) => s.trim()).filter(Boolean);
}

app.post('/api/generate', limiter(20, 60 * 1000), async (req, res) => {
  const { tool: toolId, topic, tone } = req.body || {};
  const tool = TOOLS.find((t) => t.id === toolId);
  const cleanTopic = String(topic || '').trim().slice(0, 200);
  if (!tool) return res.status(400).json({ error: 'أداة غير معروفة.' });
  if (cleanTopic.length < 2) return res.status(400).json({ error: 'اكتب موضوعاً من حرفين على الأقل.' });
  const cleanTone = TONES.includes(tone) ? tone : TONES[0];

  if (process.env.OPENAI_API_KEY) {
    try {
      const items = await generateWithAI(tool, cleanTopic, cleanTone);
      if (items.length) return res.json({ items, source: 'ai' });
    } catch (err) {
      console.error('AI error:', err.message);
    }
  }
  res.json({ items: tool.fallback(cleanTopic), source: 'template' });
});

/* ---------- صفحة التواصل ---------- */
app.post('/api/contact', limiter(5, 10 * 60 * 1000), async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 100);
  const email = String(req.body?.email || '').trim().slice(0, 150);
  const message = String(req.body?.message || '').trim().slice(0, 2000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
    return res.status(400).json({ error: 'تحقق من الاسم والبريد والرسالة.' });
  }
  try {
    if (process.env.MONGODB_URI) {
      await Message.create({ name, email, message });
    } else {
      const dir = path.join(__dirname, 'data');
      const file = path.join(dir, 'messages.json');
      fs.mkdirSync(dir, { recursive: true });
      const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
      all.push({ name, email, message, date: new Date().toISOString() });
      fs.writeFileSync(file, JSON.stringify(all, null, 2));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'تعذر حفظ الرسالة. حاول لاحقاً.' });
  }
});

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`ContentCraft AI يعمل على http://localhost:${PORT}`));