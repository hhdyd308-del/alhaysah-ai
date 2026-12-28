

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

  if (menuToggle) {
    menuToggle.setAttribute("aria-expanded", String(open));
  }
}

if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    setSidebar(!document.body.classList.contains("sidebar-open"));
  });
}

if (sidebarBackdrop) {
  sidebarBackdrop.addEventListener("click", () => {
    setSidebar(false);
  });
}

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
    return true;
  } catch {
    alert("تعذر حفظ المحادثة. قد تكون مساحة التخزين ممتلئة.");
    return false;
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

  if (messages.length === 0) {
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
      savedChats = savedChats.filter(
        item => item.id !== chat.id
      );

      if (currentChatId === chat.id) {
        currentChatId = null;
        messages = [];
        renderMessages();
      }

      saveChats();
      renderSavedChats();
    });

    item.appendChild(openButton);
    item.appendChild(deleteButton);
    list.appendChild(item);
  });
}

function saveCurrentChat() {
  if (messages.length === 0) return;

  if (!currentChatId) {
    currentChatId = String(Date.now());
  }

  const firstMessage = messages.find(
    item => item.role === "user"
  );

  const chat = {
    id: currentChatId,
    title: firstMessage
      ? firstMessage.content.slice(0, 35)
      : "محادثة جديدة",
    messages: messages,
    model: modelSelect ? modelSelect.value : "",
    updatedAt: Date.now()
  };

  const index = savedChats.findIndex(
    item => item.id === currentChatId
  );

  if (index >= 0) {
    savedChats[index] = chat;
  } else {
    savedChats.unshift(chat);
  }

  saveChats();
  renderSavedChats();
}

if (newChatButton) {
  newChatButton.addEventListener("click", () => {
    currentChatId = null;
    messages = [];
    messageInput.value = "";

    renderMessages();
    setSidebar(false);
    messageInput.focus();
  });
}

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async event => {
    event.preventDefault();

    const message = messageInput.value.trim();

    if (!message || (sendButton && sendButton.disabled)) {
      return;
    }

    messages.push({
      role: "user",
      content: message
    });

    addMessage(message, "user-message");
    messageInput.value = "";

    const loading = addMessage(
      "جاري التفكير...",
      "ai-message"
    );

    if (sendButton) sendButton.disabled = true;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          messages,
          model: modelSelect
            ? modelSelect.value
            : "@cf/qwen/qwen3.8-27b"
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "حدث خطأ");
      }

      const answer = data.answer || "لم يصل رد من النموذج.";

      loading.textContent = answer;

      messages.push({
        role: "assistant",
        content: answer
      });

      saveCurrentChat();

    } catch (error) {
      loading.textContent = error.message;
      messages.pop();

    } finally {
      if (sendButton) sendButton.disabled = false;
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  });
}

renderSavedChats();
renderMessages();
