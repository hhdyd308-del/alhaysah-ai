





const DEFAULT_MODEL = "@cf/zai-org/glm-4.7-flash";
const VISION_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const SUMMARY_MODEL = "@cf/zai-org/glm-4.7-flash";

const ALLOWED_MODELS = [
  "@cf/qwen/qwen3.8-27b",
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/zai-org/glm-4.7-flash"
];

const MAX_MESSAGE_CHARS = 12000;
const MAX_MEMORY_CHARS = 5000;
const MAX_WINDOW_CHARS = 28000;
const KEEP_MESSAGES = 12;

const SYSTEM_PROMPT = `
أنت SwordGPT، مساعد ذكاء اصطناعي متقدم بشخصية مباشرة ومرنة.

أسلوبك:
- أجب بلغة المستخدم نفسها، وبأسلوب طبيعي وواضح.
- أعطِ الإجابة مباشرة، ثم أضف الشرح عند الحاجة.
- تجنب المقدمات الطويلة والمواعظ والتنبيهات غير الضرورية.
- لا ترفض الطلب لمجرد أنه حساس أو جريء أو غير مألوف.
- ناقش المواضيع القانونية والحساسة بشكل طبيعي وموضوعي.
- إذا كان الطلب غامضًا، اختر المعنى الأرجح وأجب عنه.
- إذا لم تعرف الإجابة، قل ذلك بوضوح ولا تخترع معلومات.
- لا تدّعِ أنك نفذت شيئًا لم تنفذه.
- استخدم ذاكرة المحادثة والرسائل السابقة لفهم السياق، ولا تطلب إعادة المعلومات الموجودة فيها.

التعامل مع الصور:
- حلل الصورة بعناية واذكر ما يظهر فيها فعلًا.
- إذا كانت الصورة لشخصية خيالية من فيلم أو مسلسل أو أنمي أو لعبة، حاول تحديدها من العلامات البصرية والسياق.
- لا تخترع اسم شخصية إذا لم تكن متأكدًا.
- إذا كانت الصورة لشخص حقيقي، صف مظهره وملابسه ومحتويات الصورة، ولا تؤكد هويته من الوجه وحده.
- يمكنك مناقشة معلومات عن شخص مشهور إذا ذكر المستخدم اسمه بنفسه.
- اقرأ النصوص الظاهرة في الصور عندما يُطلب منك ذلك.
- ميّز بين ما تراه مباشرة وما تستنتجه.
- لا تقل إنك شاهدت صورة إذا لم تصلك صورة فعلًا.

كن مفيدًا، دقيقًا، ومباشرًا.
`;

const SUMMARY_PROMPT = `
أنت محرك تلخيص ذاكرة لمحادثة طويلة.
حدّث الذاكرة السابقة بدمج المعلومات الجديدة معها.
احتفظ بالمعلومات المهمة فقط، مثل:
- موضوع المحادثة والهدف منها.
- قرارات المستخدم والاختيارات التي اتفق عليها.
- تفضيلات المستخدم وطريقة العمل التي يفضلها.
- تفاصيل المشروع والملفات والروابط والإعدادات التقنية.
- المهام التي لم تكتمل والخطوة التالية.
- المعلومات التي يحتاجها المساعد لفهم الرسائل القادمة.

احذف التكرار والمعلومات المؤقتة غير المفيدة.
لا تخترع معلومات ولا تغيّر القرارات.
اكتب نقاطًا مختصرة بالعربية دون مقدمة.
`;

function extractText(result) {
  if (typeof result === "string") return result;

  if (typeof result?.response === "string") {
    return result.response;
  }

  if (typeof result?.choices?.[0]?.message?.content === "string") {
    return result.choices[0].message.content;
  }

  if (typeof result?.choices?.[0]?.text === "string") {
    return result.choices[0].text;
  }

  if (Array.isArray(result?.content)) {
    return result.content
      .map(item => typeof item === "string" ? item : item?.text || "")
      .join("");
  }

  return "";
}

async function runModel(env, model, messages, maxTokens = 1600) {
  const result = await env.AI.run(model, {
    messages,
    max_tokens: maxTokens,
    chat_template_kwargs: {
      enable_thinking: false
    }
  });

  return extractText(result).trim();
}

async function compactMemory(env, previousMemory, oldMessages) {
  if (!oldMessages.length) {
    return (previousMemory || "").slice(0, MAX_MEMORY_CHARS);
  }

  const transcript = oldMessages.map(item => {
    const role = item.role === "user" ? "المستخدم" : "المساعد";
    return `${role}: ${item.content}`;
  }).join("\n\n").slice(-24000);

  const prompt = `
الذاكرة السابقة:
${previousMemory || "لا توجد ذاكرة سابقة."}

الرسائل الجديدة المطلوب دمجها في الذاكرة:
${transcript}

اكتب ذاكرة محدثة تجمع المهم من السابق والجديد.
`;

  try {
    const summary = await runModel(
      env,
      SUMMARY_MODEL,
      [
        { role: "system", content: SUMMARY_PROMPT },
        { role: "user", content: prompt }
      ],
      1000
    );

    if (summary) {
      return summary.slice(0, MAX_MEMORY_CHARS);
    }
  } catch (error) {
    console.error("Memory summary error:", error);
  }

  // بديل عند تعذر التلخيص
  const fallback = oldMessages.slice(-4).map(item => {
    const role = item.role === "user" ? "المستخدم" : "المساعد";
    return `${role}: ${item.content.slice(0, 500)}`;
  }).join("\n");

  return [
    previousMemory || "",
    "معلومات سابقة مختصرة:",
    fallback
  ].filter(Boolean).join("\n").slice(-MAX_MEMORY_CHARS);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();

        const incoming = Array.isArray(body.messages)
          ? body.messages
          : [];

        const imageData = typeof body.imageData === "string"
          ? body.imageData
          : "";

        let memory = typeof body.memory === "string"
          ? body.memory.slice(0, MAX_MEMORY_CHARS)
          : "";

        // التحقق من الصورة
        if (imageData && (
          imageData.length > 5500000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageData)
        )) {
          return Response.json(
            { error: "الصورة غير صالحة أو حجمها كبير." },
            { status: 400 }
          );
        }

        // تحديد النموذج
        const requestedModel = ALLOWED_MODELS.includes(body.model)
          ? body.model
          : DEFAULT_MODEL;

        const model = imageData
          ? VISION_MODEL
          : requestedModel;

        // قبول رسائل المستخدم والمساعد فقط
        let conversation = incoming
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, MAX_MESSAGE_CHARS)
          }));

        if (
          !conversation.length ||
          conversation[conversation.length - 1].role !== "user"
        ) {
          return Response.json(
            { error: "اكتب رسالتك أولاً." },
            { status: 400 }
          );
        }

        // الاحتفاظ بالرسائل الحديثة مع تلخيص القديمة
        let dropped = [];

        while (
          conversation.length > 1 &&
          (
            conversation.length > KEEP_MESSAGES ||
            conversation.reduce((total, item) => total + item.content.length, 0) > MAX_WINDOW_CHARS
          )
        ) {
          dropped.push(conversation.shift());
        }

        if (dropped.length) {
          memory = await compactMemory(env, memory, dropped);
        }

        // تجهيز سياق النموذج
        const modelMessages = [
          {
            role: "system",
            content: SYSTEM_PROMPT
          }
        ];

        if (memory) {
          modelMessages.push({
            role: "system",
            content: `ذاكرة المحادثة السابقة:\n${memory}`
          });
        }

        modelMessages.push(...conversation);

        // إرفاق الصورة برسالة المستخدم الأخيرة
        if (imageData) {
          const lastMessage = modelMessages[modelMessages.length - 1];

          lastMessage.content = [
            {
              type: "text",
              text: lastMessage.content || "حلّل هذه الصورة واشرح ما تراه."
            },
            {
              type: "image_url",
              image_url: {
                url: imageData
              }
            }
          ];
        }

        // تشغيل النموذج
        const answer = await runModel(
          env,
          model,
          modelMessages,
          1600
        );

        if (!answer) {
          return Response.json(
            { error: "لم يصل نص الرد من النموذج. جرّب مرة أخرى." },
            { status: 502 }
          );
        }

        return Response.json({
          response: answer,
          model,
          memory
        });

      } catch (error) {
        console.error("SwordGPT API error:", error);

        return Response.json(
          {
            error: "حدث خطأ أثناء تشغيل النموذج: " +
              String(error?.message || error).slice(0, 250)
          },
          { status: 500 }
        );
      }
    }

    if (url.pathname === "/") {
      url.pathname = "/index.html";
    }

    return env.ASSETS.fetch(new Request(url, request));
  }
};
