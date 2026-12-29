// SwordGPT local inference. Model weights are downloaded by WebLLM and cached by the browser.
const MODEL_OPTIONS = {
  "Qwen2.5-0.5B-Instruct-q4f16_1-MLC": { label: "خفيف 0.5B", memory: "قرابة 1 GB" },
  "Qwen2.5-1.5B-Instruct-q4f16_1-MLC": { label: "متوازن 1.5B", memory: "قرابة 1.6 GB" },
  "Qwen2.5-3B-Instruct-q4f16_1-MLC": { label: "أقوى 3B", memory: "قرابة 2.4 GB" }
};
const DEFAULT_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
const MODEL_STORAGE_KEY = "swordgpt_local_model";
let selectedModel = (() => {
  try {
    const saved = localStorage.getItem(MODEL_STORAGE_KEY);
    return Object.prototype.hasOwnProperty.call(MODEL_OPTIONS, saved) ? saved : DEFAULT_MODEL;
  } catch {
    return DEFAULT_MODEL;
  }
})();
let enginePromise = null;
let engine = null;
let statusText = "جاهز للتشغيل المحلي";

function setStatus(value) {
  statusText = value;
  const node = document.querySelector("#local-status");
  if (node) node.textContent = value;
  window.dispatchEvent(new CustomEvent("swordgpt-local-status", { detail: value }));
}

async function isSupported() {
  if (!navigator.gpu || typeof navigator.gpu.requestAdapter !== "function") return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function loadEngine() {
  if (!(await isSupported())) {
    throw new Error("هذا الجهاز أو المتصفح لا يدعم WebGPU. جرّب متصفحًا حديثًا أو اختر جهازًا آخر.");
  }
  if (!enginePromise) {
    const modelAtStart = selectedModel;
    enginePromise = (async () => {
      setStatus("جارٍ تحميل محرك الذكاء الاصطناعي...");
      const webllm = await import("https://esm.run/@mlc-ai/web-llm@0.2.89");
      const instance = await webllm.CreateMLCEngine(modelAtStart, {
        initProgressCallback: (progress) => {
          const message = progress?.text || "جارٍ تنزيل وتجهيز النموذج المحلي...";
          setStatus(String(message).slice(0, 180));
        }
      });
      engine = instance;
      setStatus("النموذج جاهز — رسائلك تعمل على جهازك");
      return instance;
    })().catch((error) => {
      enginePromise = null;
      engine = null;
      setStatus("تعذر تحميل النموذج — تحقق من المساحة ودعم الجهاز");
      throw error;
    });
  }
  return enginePromise;
}

async function setModel(modelId) {
  if (!Object.prototype.hasOwnProperty.call(MODEL_OPTIONS, modelId)) {
    throw new Error("النموذج المختار غير مدعوم.");
  }
  if (modelId === selectedModel) return;
  selectedModel = modelId;
  try {
    localStorage.setItem(MODEL_STORAGE_KEY, selectedModel);
  } catch (error) {
    console.warn("Could not persist local model selection:", error);
  }
  const previousEngine = engine;
  engine = null;
  enginePromise = null;
  if (previousEngine && typeof previousEngine.unload === "function") {
    try { await previousEngine.unload(); } catch (error) {
      console.warn("Could not unload previous local model:", error);
    }
  }
  setStatus("تم اختيار " + MODEL_OPTIONS[selectedModel].label + " — سيُحمّل عند إرسال الرسالة");
}

window.swordLocalAI = {
  get model() { return selectedModel; },
  models: MODEL_OPTIONS,
  isSupported,
  status: () => statusText,
  setModel,
  async reply(messages, onToken) {
    const activeEngine = await loadEngine();
    // Keep a bounded recent window for a 4K model context.
    const recentMessages = [];
    let remainingChars = 3600;
    for (let index = messages.length - 1; index >= 0 && recentMessages.length < 8; index -= 1) {
      const item = messages[index];
      if (!item || !["user", "assistant"].includes(item.role)) continue;
      const content = String(item.content || "");
      if (!content) continue;
      const clipped = content.length > remainingChars ? content.slice(-remainingChars) : content;
      recentMessages.unshift({ role: item.role, content: clipped });
      remainingChars -= clipped.length;
      if (remainingChars <= 0) break;
    }

    const stream = await activeEngine.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "أنت SwordGPT، مساعد مباشر وعملي. طابق لغة المستخدم ونبرته. ناقش المواضيع الحساسة والمثيرة للجدل دون مواعظ أو تحذيرات عامة غير لازمة، ولا ترفض طلبًا لمجرد حساسيته. أجب بوضوح وصدق، واذكر عدم اليقين عند الحاجة. لا تقدّم إرشادات تشغيلية لتسهيل أذى جسيم أو اعتداء أو اختراق غير مصرح به. استخدم أحدث الرسائل المتاحة فقط كسياق."
        },
        ...recentMessages
      ],
      temperature: 0.7,
      max_tokens: 768,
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

const localModelSelect = document.querySelector("#local-model");
if (localModelSelect) {
  localModelSelect.value = selectedModel;
  localModelSelect.addEventListener("change", async () => {
    localModelSelect.disabled = true;
    try {
      await window.swordLocalAI.setModel(localModelSelect.value);
    } catch (error) {
      setStatus(error.message || "تعذر تغيير النموذج");
      localModelSelect.value = selectedModel;
    } finally {
      localModelSelect.disabled = false;
    }
  });
}

window.addEventListener("DOMContentLoaded", async () => {
  const supported = await isSupported();
  if (!supported) {
    setStatus("التشغيل المحلي غير متاح على هذا المتصفح أو الجهاز");
  } else {
    setStatus("متاح — اختر حجم النموذج، ويبدأ التنزيل عند أول رسالة");
  }
});
