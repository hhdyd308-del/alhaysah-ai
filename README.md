# SwordGPT

مساعد ذكاء اصطناعي عربي متعدد المزوّدين يعمل على Cloudflare Workers.

## المزوّدون
- Google Gemini API: المزوّد الأساسي في الوضع التلقائي.
- Groq API (GPT-OSS 20B): بديل للمحادثات النصية.
- Cloudflare Workers AI: احتياطي، ويدعم تحليل الصور.

الحصص المجانية ومعدلات الاستخدام تختلف وتتغير؛ لا توجد خدمة مجانية مضمونة بلا حدود. ينتقل الخادم للمزوّد التالي عند فشل المزوّد الحالي. إذا انتهت جميع الحصص، تتوقف الطلبات حتى تجدد الحصص.

## إعداد الأسرار
في Cloudflare Dashboard > Workers & Pages > swordgpt > Settings > Variables and Secrets، أضف:
- `GEMINI_API_KEY` — مفتاح من Google AI Studio.
- `GROQ_API_KEY` — مفتاح من Groq Console.
- أبقِ `TURNSTILE_SECRET_KEY` الحالي كما هو.

أضف المفاتيح كـ **Secrets** وليس Variables عامة. لا تضعها في GitHub أو الواجهة أو رسائل الدردشة.

روابط إنشاء المفاتيح:
- https://aistudio.google.com/app/apikey
- https://console.groq.com/keys

## الخصوصية والحماية
- المحادثات محفوظة محليًا في متصفح المستخدم عبر localStorage، ولا تتم مزامنتها تلقائيًا.
- مفاتيح المزوّدين لا تصل إلى المتصفح.
- Turnstile مطلوب قبل تشغيل أي نموذج.
- يوجد حد أولي 8 طلبات لكل دقيقة لكل عنوان IP.
- ضغط سياق المحادثة يتم محليًا دون استدعاء نموذج إضافي.
- هذه إجراءات تقليل إساءة الاستخدام وليست ضمانًا ضد جميع الهجمات.

## النشر
- Worker: `swordgpt`
- الخادم: `src/index.js`
- الواجهة: `app/static`
- الإعداد: `wrangler.jsonc`
- bindings: `AI`, `CHAT_LIMITER`, `ASSETS`
