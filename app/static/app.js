
const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");
const modelSelect = document.querySelector("#model");
const newChatButton = document.querySelector("#new-chat");
const sendButton = document.querySelector("#send");

let messages = [];

function addMessage(text, className) {
  const div = document.createElement("div");
  div.className = className;
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

if (newChatButton) {
  newChatButton.addEventListener("click", () => {
    messages = [];
    chatBox.innerHTML = `
      <div class="welcome">
        أهلًا بك! اكتب سؤالك وسأحاول مساعدتك.
      </div>
    `;
    messageInput.value = "";
    messageInput.focus();
  });
}

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = messageInput.value.trim();
    if (!message) return;

    addMessage(message, "user-message");

    messages.push({
      role: "user",
      content: message
    });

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

    } catch (error) {
      loading.textContent = error.message;
      messages.pop();
    } finally {
      if (sendButton) sendButton.disabled = false;
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  });
}

