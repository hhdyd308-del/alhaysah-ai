// Local-first inference: model weights are downloaded once and cached by the browser.
const MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
let enginePromise = null;
let engine = null;
let statusText = "جاهز للتشغيل المحلي";

function setStatus(value) {
  statusText = value;
  const node = document.querySelector("#local-status");
  if (node) node.textContent = value;
  window.dispatchEvent(new CustomEvent("swordgpt-local-status", { detail: value }));
}

async function loadEngine() {
  if (!navigator.gpu) {
    throw new Error("هذا المتصفح لا يدعم WebGPU؛ جرّب متصفحًا وجهازًا أحدث أو اختر الوضع السحابي.");
  }
  if (!enginePromise) {
    enginePromise = (async () => {
      setStatus("جارٍ تحميل محرك الذكاء الاصطناعي...");
      const webllm = await import("https://esm.run/@mlc-ai/web-llm@0.2.89");
      const instance = await webllm.CreateMLCEngine(MODEL_ID, {
        initProgressCallback: (progress) => {
          const text = progress?.text || "جارٍ تجهيز النموذج المحلي...";
          setStatus(text.slice(0, 180));
        }
      });
      engine = instance;
      setStatus("النموذج المحلي جاهز — تعمل المحادثة على جهازك");
      return instance;
    })().catch((error) => {
      enginePromise = null;
      engine = null;
      setStatus("تعذر تشغيل النموذج المحلي");
      throw error;
    });
  }
  return enginePromise;
}

window.swordLocalAI = {
  model: MODEL_ID,
  async isSupported() {
    if (!navigator.gpu || typeof navigator.gpu.requestAdapter !== "function") return false;
    try {
      const adapter = await navigator.gpu.requestAdapter();
      return Boolean(adapter);
    } catch {
      return false;
    }
  },
  status: () => statusText,
  async reply(messages, onToken) {
    const activeEngine = await loadEngine();
    // The model has a 4K context window. Keep a bounded recent window so
    // long-running chats (including 1,000+ turns) do not overflow it.
    const recentMessages = [];
    let remainingChars = 3600;
    for (let index = messages.length - 1; index >= 0 && recentMessages.length < 8; index -= 1) {
      const item = messages[index];
      if (!item || !["user", "assistant"].includes(item.role)) continue;
      const content = String(item.content || "");
      if (!content) continue;
      const clipped = content.length > remainingChars
        ? content.slice(-remainingChars)
        : content;
      recentMessages.unshift({ role: item.role, content: clipped });
      remainingChars -= clipped.length;
      if (remainingChars <= 0) break;
    }

    const stream = await activeEngine.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "أنت SwordGPT، مساعد عربي مفيد وواضح. أجب بلغة المستخدم وبشكل مباشر وعملي. لا ترفض الأسئلة المشروعة لمجرد حساسيتها، ولا تخترع معلومات. لا تقدم تعليمات تشغيلية لإيذاء الآخرين أو اختراق غير مصرح به. قد لا ترى إلا أحدث الرسائل من المحادثة."
        },
        ...recentMessages
      ],
      temperature: 0.7,
      max_tokens: 512,
      stream: true
    });

    let answer = "";
    for await (const chunk of stream) {
      const token = chunk.choices?.[0]?.delta?.content || "";
      if (token) {
        answer += token;
        if (typeof onToken === "function") onToken(token, answer);
      }
    }
    if (!answer.trim()) throw new Error("لم ينتج النموذج المحلي ردًا. حاول مرة أخرى.");
    return answer.trim();
  }
};

window.addEventListener("DOMContentLoaded", async () => {
  const supported = await window.swordLocalAI.isSupported();
  if (!supported) {
    setStatus("التشغيل المحلي غير متاح على هذا المتصفح أو الجهاز");
  } else {
    setStatus("التشغيل المحلي متاح — النموذج يُحمّل عند أول رسالة");
  }
});
