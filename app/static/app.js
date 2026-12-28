

const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");
const modelSelect = document.querySelector("#model");
const newChatButton = document.querySelector("#new-chat");
const sendButton = document.querySelector("#send");
const menuToggle = document.querySelector("#menu-toggle");
const sidebarBackdrop = document.querySelector("#sidebar-backdrop");

const STORAGE_KEY = "alhaysah_saved_chats";

let messages = [];
let currentChatId = null;
let savedChats = [];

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

function addMessage(text, className) {
  const div = document.createElement("div");
  div.className = className;
  div.textContent = text;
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
      item.role === "user" ? "user-message" : "ai-message"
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
      ? firstMessage.content.slice(0, 35)
      : "محادثة جديدة",
    messages,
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

newChatButton?.addEventListener("click", () => {
  currentChatId = null;
  messages = [];
  messageInput.value = "";
  renderMessages();
  setSidebar(false);
  messageInput.focus();
});

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async event => {
    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message || sendButton?.disabled) return;

    messages.push({
      role: "user",
      content: message
    });

    addMessage(message, "user-message");
    messageInput.value = "";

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
          messages,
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
