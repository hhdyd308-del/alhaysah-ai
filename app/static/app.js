

const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");
const modelSelect = document.querySelector("#model");
const localModelSelect = document.querySelector("#local-model");
const newChatButton = document.querySelector("#new-chat");
const sendButton = document.querySelector("#send");
const menuToggle = document.querySelector("#menu-toggle");
const sidebarBackdrop = document.querySelector("#sidebar-backdrop");
const imageInput = document.querySelector("#image-input");
const attachImageButton = document.querySelector("#attach-image");
const imagePreview = document.querySelector("#image-preview");
const previewImage = document.querySelector("#preview-image");
const removeImageButton = document.querySelector("#remove-image");

const STORAGE_KEY = "alhaysah_saved_chats";
const MAX_MEMORY_CHARS = 3500;
const MAX_SAVED_CHATS = 25;
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const MAX_MESSAGE_CHARS = 8000;

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(error => {
      console.warn("SwordGPT offline shell registration failed:", error);
    });
  });
}

let messages = [];
let contextMessages = [];
let currentChatId = null;
let currentMemory = "";
let savedChats = [];
let selectedImage = null;
let requestInProgress = false;

try {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  savedChats = Array.isArray(stored) ? stored : [];
} catch {
  savedChats = [];
}

function setSidebar(open) {
  document.body.classList.toggle("sidebar-open", open);
  menuToggle?.setAttribute("aria-expanded", String(open));
}

menuToggle?.addEventListener("click", () => {
  if (requestInProgress) return;
  setSidebar(!document.body.classList.contains("sidebar-open"));
});

sidebarBackdrop?.addEventListener("click", () => {
  if (!requestInProgress) setSidebar(false);
});

function setBusy(busy) {
  requestInProgress = busy;

  if (sendButton) sendButton.disabled = busy;
  if (newChatButton) newChatButton.disabled = busy;
  if (messageInput) messageInput.disabled = busy;
  if (attachImageButton) attachImageButton.disabled = busy;
  if (modelSelect) modelSelect.disabled = busy;
  if (localModelSelect) localModelSelect.disabled = busy;
  if (imageInput) imageInput.disabled = busy;

  chatForm?.setAttribute("aria-busy", String(busy));
}

function resetTurnstile() {
  window.swordgptToken = null;

  if (
    window.turnstile &&
    window.swordgptWidgetId !== null &&
    window.swordgptWidgetId !== undefined
  ) {
    try {
      window.turnstile.reset(window.swordgptWidgetId);
    } catch (error) {
      console.error("Turnstile reset error:", error);
    }
  }
}

function cleanStoredMessages(items) {
  if (!Array.isArray(items)) return [];

  return items
    .filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string"
    )
    .map(item => ({
      role: item.role,
      content: item.content.slice(0, MAX_MESSAGE_CHARS),
      hadImage: Boolean(item.hadImage || item.image)
    }));
}

function saveChats() {
  const cleanChats = savedChats
    .slice(0, MAX_SAVED_CHATS)
    .map(chat => ({
      ...chat,
      messages: cleanStoredMessages(chat.messages),
      contextMessages: cleanStoredMessages(chat.contextMessages)
    }));

  savedChats = cleanChats;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
    return true;
  } catch (error) {
    console.warn("Storage limit reached. Removing older chats.", error);

    savedChats = savedChats.slice(0, 10);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
      return true;
    } catch (secondError) {
      console.error("Could not save chats:", secondError);
      return false;
    }
  }
}

function addMessage(text, className, image = null) {
  const div = document.createElement("div");
  div.className = className;

  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = "الصورة المرسلة";
    img.className = "chat-image";
    div.appendChild(img);
  }

  if (text) {
    const content = document.createElement("div");
    content.textContent = text;
    div.appendChild(content);
  }

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;

  return div;
}

function renderMessages() {
  chatBox.innerHTML = "";

  if (!messages.length) {
    const welcome = document.createElement("div");
    welcome.className = "welcome";
    welcome.textContent = "أهلًا بك! اكتب سؤالك وسأحاول مساعدتك.";
    chatBox.appendChild(welcome);
    return;
  }

  messages.forEach(item => {
    const text = item.hadImage && !item.image
      ? `${item.content || ""}\n[صورة مرفقة سابقًا، أعد إرسالها لتحليلها]`
      : item.content;

    addMessage(
      text,
      item.role === "user" ? "user-message" : "ai-message",
      item.image || null
    );
  });
}

function renderSavedChats() {
  const list = document.querySelector("#saved-chat-list");
  if (!list) return;

  list.innerHTML = "";

  savedChats.forEach(chat => {
    const item = document.createElement("div");
    item.className = "saved-chat-item";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = chat.title || "محادثة جديدة";
    openButton.disabled = requestInProgress;

    openButton.addEventListener("click", () => {
      if (requestInProgress) return;

      currentChatId = chat.id;
      messages = cleanStoredMessages(chat.messages);

      contextMessages = Array.isArray(chat.contextMessages)
        ? cleanStoredMessages(chat.contextMessages)
        : messages.slice(-10).map(message => ({
            role: message.role,
            content: message.content
          }));

      currentMemory = typeof chat.memory === "string"
        ? chat.memory.slice(0, MAX_MEMORY_CHARS)
        : "";

      if (modelSelect && chat.model) {
        modelSelect.value = chat.model;
      }

      clearSelectedImage();
      renderMessages();
      setSidebar(false);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "حذف";
    deleteButton.disabled = requestInProgress;

    deleteButton.addEventListener("click", () => {
      if (requestInProgress) return;

      savedChats = savedChats.filter(c => c.id !== chat.id);

      if (currentChatId === chat.id) {
        currentChatId = null;
        messages = [];
        contextMessages = [];
        currentMemory = "";
        renderMessages();
      }

      saveChats();
      renderSavedChats();
    });

    item.append(openButton, deleteButton);
    list.appendChild(item);
  });
}

function saveCurrentChat() {
  if (!messages.length) return;

  if (!currentChatId) {
    currentChatId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  const firstMessage = messages.find(item => item.role === "user");

  const savedMessages = messages.map(item => ({
    role: item.role,
    content: item.content,
    hadImage: Boolean(item.hadImage || item.image)
  }));

  const savedContext = contextMessages.map(item => ({
    role: item.role,
    content: item.content
  }));

  const chat = {
    id: currentChatId,
    title: firstMessage
      ? (firstMessage.content.slice(0, 35) || "محادثة بصورة")
      : "محادثة جديدة",
    messages: savedMessages,
    contextMessages: savedContext,
    memory: currentMemory.slice(0, MAX_MEMORY_CHARS),
    model: modelSelect?.value || "",
    updatedAt: Date.now()
  };

  const index = savedChats.findIndex(item => item.id === currentChatId);

  if (index >= 0) {
    savedChats[index] = chat;
  } else {
    savedChats.unshift(chat);
  }

  savedChats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  savedChats = savedChats.slice(0, MAX_SAVED_CHATS);

  saveChats();
  renderSavedChats();
}

function clearSelectedImage() {
  selectedImage = null;

  if (imageInput) imageInput.value = "";
  if (imagePreview) imagePreview.hidden = true;
  if (previewImage) previewImage.src = "";
}

attachImageButton?.addEventListener("click", () => {
  if (!requestInProgress) imageInput?.click();
});

imageInput?.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("اختر صورة بصيغة JPG أو PNG أو WebP.");
    imageInput.value = "";
    return;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    alert("حجم الصورة كبير. الحد الأقصى 4 ميجابايت.");
    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    if (typeof reader.result !== "string") {
      alert("تعذر قراءة الصورة.");
      return;
    }

    selectedImage = reader.result;
    previewImage.src = selectedImage;
    imagePreview.hidden = false;
  };

  reader.onerror = () => {
    alert("تعذر قراءة الصورة. حاول مرة أخرى.");
  };

  reader.readAsDataURL(file);
});

removeImageButton?.addEventListener("click", () => {
  if (!requestInProgress) clearSelectedImage();
});

newChatButton?.addEventListener("click", () => {
  if (requestInProgress) return;

  currentChatId = null;
  messages = [];
  contextMessages = [];
  currentMemory = "";

  if (messageInput) messageInput.value = "";

  clearSelectedImage();
  renderMessages();
  setSidebar(false);
  messageInput?.focus();
});

if (messageInput) {
  messageInput.maxLength = MAX_MESSAGE_CHARS;
}

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (requestInProgress) return;

    const message = messageInput.value.trim();
    const imageData = selectedImage;

    if ((!message && !imageData) || message.length > MAX_MESSAGE_CHARS) {
      return;
    }

    const contextLengthBeforeRequest = contextMessages.length;

    const userMessage = {
      role: "user",
      content: message,
      image: imageData || null
    };

    messages.push(userMessage);

    contextMessages.push({
      role: "user",
      content: message
    });

    addMessage(message, "user-message", imageData);

    messageInput.value = "";
    clearSelectedImage();
    saveCurrentChat();

    const loading = addMessage("جاري التفكير...", "ai-message");

    setBusy(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);

    try {
      // Local mode never sends chat text to the server or a third-party API.
      if ((modelSelect?.value || "local") === "local") {
        if (imageData) {
          throw new Error("تحليل الصور غير متاح في النموذج المحلي حاليًا. أزل الصورة أو اختر مزوّدًا سحابيًا يدويًا.");
        }
        if (!window.swordLocalAI) {
          throw new Error("محرك الذكاء الاصطناعي المحلي لم يجهز بعد. حدّث الصفحة وحاول مجددًا.");
        }
        if (!(await window.swordLocalAI.isSupported())) {
          throw new Error("جهازك أو متصفحك لا يدعم WebGPU للتشغيل المحلي. اختر الوضع السحابي أو استخدم جهازًا مدعومًا.");
        }
        loading.textContent = "جارٍ تجهيز النموذج المحلي لأول مرة...";
        const answer = await window.swordLocalAI.reply(
          contextMessages,
          (_token, fullText) => {
            loading.textContent = fullText;
            chatBox.scrollTop = chatBox.scrollHeight;
          }
        );
        loading.textContent = answer;
        const assistantMessage = { role: "assistant", content: answer };
        messages.push(assistantMessage);
        contextMessages.push(assistantMessage);
        saveCurrentChat();
        return;
      }

      if (typeof window.swordgptGetTurnstileToken !== "function") {
        throw new Error("تعذر تشغيل التحقق الأمني. حدّث الصفحة وحاول مجددًا.");
      }

      // Load the anti-bot challenge only for an explicitly selected cloud request.
      if (typeof window.swordgptEnsureTurnstile === "function") {
        await window.swordgptEnsureTurnstile();
      }
      // احصل على رمز جديد لكل طلب؛ لا نعيد استخدام رمز Turnstile السابق.
      const turnstileToken = await window.swordgptGetTurnstileToken();

      const requestMessages = contextMessages.map(item => ({
        role: item.role,
        content: item.content
      }));

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        signal: controller.signal,
        body: JSON.stringify({
          messages: requestMessages,
          imageData,
          memory: currentMemory,
          model: modelSelect?.value || "@cf/zai-org/glm-4.7-flash",
          turnstileToken
        })
      });

      if (!response.ok) {
        let errorData = {};
        try { errorData = await response.json(); } catch {}
        throw new Error(
          typeof errorData.error === "string"
            ? errorData.error
            : "حدث خطأ أثناء الاتصال بالنموذج."
        );
      }

      if (!response.body) {
        throw new Error("المتصفح لا يدعم استقبال الرد المتدفق.");
      }

      let answer = "";
      let streamBuffer = "";
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      const handleStreamData = rawData => {
        const raw = rawData.trim();
        if (!raw || raw === "[DONE]") return;

        let event;
        try {
          event = JSON.parse(raw);
        } catch {
          // Ignore non-JSON SSE comments/metadata; never display protocol text.
          return;
        }

        if (event.type === "start") {
          if (typeof event.memory === "string") {
            currentMemory = event.memory.slice(0, MAX_MEMORY_CHARS);
          }
          if (event.contextReset === true) {
            contextMessages = requestMessages.slice(-6);
          }
          return;
        }

        if (event.type === "error") {
          throw new Error(event.error || "انقطع الاتصال أثناء توليد الرد.");
        }

        // Support both Workers AI response chunks and OpenAI-compatible
        // chat-completion streaming chunks.
        const geminiParts = event.candidates?.[0]?.content?.parts;
        const geminiText = Array.isArray(geminiParts)
          ? geminiParts.map(part => typeof part?.text === "string" ? part.text : "").join("")
          : "";
        const contentValue =
          event.choices?.[0]?.delta?.content ??
          event.choices?.[0]?.message?.content ??
          event.choices?.[0]?.text ??
          event.delta?.content ??
          event.result?.choices?.[0]?.delta?.content ??
          event.result?.choices?.[0]?.message?.content ??
          event.result?.choices?.[0]?.text ??
          geminiText;

        const contentText = Array.isArray(contentValue)
          ? contentValue.map(part =>
              typeof part === "string" ? part :
              typeof part?.text === "string" ? part.text : ""
            ).join("")
          : typeof contentValue === "string" ? contentValue : "";

        const token =
          typeof event.response === "string" ? event.response :
          typeof event.token === "string" ? event.token :
          typeof event.text === "string" ? event.text :
          typeof event.result?.response === "string" ? event.result.response :
          typeof event.output_text === "string" ? event.output_text :
          typeof event.generated_text === "string" ? event.generated_text :
          contentText;

        if (token) {
          answer += token;
          loading.textContent = answer;
          chatBox.scrollTop = chatBox.scrollHeight;
        }
      };

      // Parse SSE data lines as soon as each line arrives. This works even
      // when the server/proxy splits events differently across network chunks.
      const processStreamLine = line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(":")) return;
        if (trimmed.startsWith("data:")) {
          handleStreamData(trimmed.slice(5));
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        streamBuffer += decoder.decode(value, { stream: true });
        const lines = streamBuffer.split(/\r?\n/);
        streamBuffer = lines.pop() || "";
        for (const line of lines) processStreamLine(line);
      }

      streamBuffer += decoder.decode();
      if (streamBuffer.trim()) processStreamLine(streamBuffer);

      if (!answer.trim()) {
        throw new Error("لم يصل نص الرد من النموذج.");
      }

      const assistantMessage = {
        role: "assistant",
        content: answer
      };

      messages.push(assistantMessage);
      contextMessages.push(assistantMessage);
      saveCurrentChat();

    } catch (error) {
      contextMessages = contextMessages.slice(0, contextLengthBeforeRequest);

      loading.textContent = error.name === "AbortError"
        ? "استغرق الطلب وقتًا طويلًا. حاول مرة أخرى."
        : error.message || "تعذر الاتصال بالخادم.";

      console.error("SwordGPT error:", error);
      saveCurrentChat();

    } finally {
      clearTimeout(timeout);

      // رمز Turnstile يستخدم مرة واحدة فقط؛ نطلب رمزًا جديدًا للمحاولة التالية.
      resetTurnstile();

      setBusy(false);
      renderSavedChats();
      chatBox.scrollTop = chatBox.scrollHeight;
      messageInput.focus();
    }
  });
}

renderSavedChats();
renderMessages();
