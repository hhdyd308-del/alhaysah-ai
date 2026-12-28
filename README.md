.
- لا يحتاج المستخدم إلى إنشاء حساب.

## النماذج

- Qwen 3.8 27B
- Google Gemma 4 26B
- GLM 4.7 Flash

## التقنيات المستخدمة

- JavaScript
- HTML
- CSS
- Cloudflare Workers
- Cloudflare Workers AI

## بنية المشروع

```text
.
├── src/
│   └── index.js
├── app/
│   └── static/
│       ├── index.html
│       ├── app.js
│       └── style.css
└── wrangler.jsonc
```

## التشغيل

1. افتح حساب Cloudflare.
2. فعّل Workers AI.
3. اربط المشروع بمستودع GitHub.
4. تأكد من إعدادات `wrangler.jsonc`.
5. انشر المشروع باستخدام Cloudflare Workers.

## الخصوصية

- المحادثات والذاكرة محفوظة محليًا في متصفح المستخدم.
- لا تتم مزامنة المحادثات تلقائيًا بين الأجهزة.
- لا تضع مفاتيح API أو بيانات سرية داخل المستودع.
- يجب إضافة حدود للاستخدام وحماية من الطلبات الآلية قبل الإطلاق العام.

## الترخيص

يُحدد لاحقًا.
