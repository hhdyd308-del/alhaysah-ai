



const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");
const modelSelect = document.querySelector("#model");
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
const MAX_MEMORY_CHARS = 5000;

let messages = [];
let currentChatId = null;
let currentMemory = "";
let savedChats = [];
let selectedImage = null;

try {
  savedChats = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  if (!Array.isArray(savedChats)) savedChats = [];
} catch {
  savedChats = [];
}

function setSidebar(open) {
  document.body.classList.toggle("sidebar-open", open);
  menuToggle?.setAttribute("aria-expanded", String(open));
}

menuToggle?.addEventListener("click", () => {
  setSidebar(!document.body.classList.contains("sidebar-open"));
});

sidebarBackdrop?.addEventListener("click", () => setSidebar(false));

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
  } catch {
    console.error("تعذر حفظ المحادثة");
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
    addMessage(
      item.content,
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

    openButton.addEventListener("click", () => {
      currentChatId = chat.id;
      messages = [...chat.messages];
      currentMemory = typeof chat.memory === "string"
        ? chat.memory.slice(0, MAX_MEMORY_CHARS)
        : "";

      if (modelSelect && chat.model) {
        modelSelect.value = chat.model;
      }

      renderMessages();
      setSidebar(false);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "حذف";

    deleteButton.addEventListener("click", () => {
      savedChats = savedChats.filter(c => c.id !== chat.id);

      if (currentChatId === chat.id) {
        currentChatId = null;
        messages = [];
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
    currentChatId = String(Date.now());
  }

  const firstMessage = messages.find(m => m.role === "user");

  const chat = {
    id: currentChatId,
    title: firstMessage
      ? firstMessage.content.slice(0, 35) || "محادثة بصورة"
      : "محادثة جديدة",
    messages,
    memory: currentMemory.slice(0, MAX_MEMORY_CHARS),
    model: modelSelect?.value || "",
    updatedAt: Date.now()
  };

  const index = savedChats.findIndex(c => c.id === currentChatId);

  if (index >= 0) {
    savedChats[index] = chat;
  } else {
    savedChats.unshift(chat);
  }

  saveChats();
  renderSavedChats();
}

function clearSelectedImage() {
  selectedImage = null;
  imageInput.value = "";
  imagePreview.hidden = true;
  previewImage.src = "";
}

attachImageButton?.addEventListener("click", () => {
  imageInput.click();
});

imageInput?.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    alert("اختر صورة بصيغة JPG أو PNG أو WebP.");
    imageInput.value = "";
    return;
  }

  if (file.size > 4 * 1024 * 1024) {
    alert("حجم الصورة كبير. الحد الأقصى 4 ميجابايت.");
    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    selectedImage = reader.result;
    previewImage.src = selectedImage;
    imagePreview.hidden = false;
  };

  reader.onerror = () => {
    alert("تعذر قراءة الصورة. حاول مرة أخرى.");
  };

  reader.readAsDataURL(file);
});

removeImageButton?.addEventListener("click", clearSelectedImage);

newChatButton?.addEventListener("click", () => {
  currentChatId = null;
  messages = [];
  currentMemory = "";
  messageInput.value = "";

  clearSelectedImage();
  renderMessages();
  setSidebar(false);
  messageInput.focus();
});

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async event => {
    event.preventDefault();

    const message = messageInput.value.trim();
    const imageData = selectedImage;

    if ((!message && !imageData) || sendButton?.disabled) return;

    messages.push({
      role: "user",
      content: message,
      image: imageData || null
    });

    addMessage(
      message,
      "user-message",
      imageData
    );

    messageInput.value = "";
    clearSelectedImage();
    saveCurrentChat();

    const loading = addMessage("جاري التفكير...", "ai-message");

    if (sendButton) sendButton.disabled = true;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: messages.map(item => ({
            role: item.role,
            content: item.content
          })),
          imageData,
          memory: currentMemory,
          model: modelSelect?.value || "@cf/zai-org/glm-4.7-flash"
        })
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error("تعذر قراءة رد الخادم.");
      }

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ من النموذج.");
      }

      const answer = typeof data.response === "string"
        ? data.response.trim()
        : "";

      if (!answer) {
        throw new Error(data.error || "لم يصل نص من النموذج.");
      }

      if (typeof data.memory === "string") {
        currentMemory = data.memory.slice(0, MAX_MEMORY_CHARS);
      }

      loading.textContent = answer;

      messages.push({
        role: "assistant",
        content: answer
      });

      saveCurrentChat();

    } catch (error) {
      loading.textContent = error.message;
      console.error("SwordGPT error:", error);
      saveCurrentChat();

    } finally {
      if (sendButton) sendButton.disabled = false;
      chatBox.scrollTop = chatBox.scrollHeight;
      messageInput.focus();
    }
  });
}

renderSavedChats();
renderMessages();
