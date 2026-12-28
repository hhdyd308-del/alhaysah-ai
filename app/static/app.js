
const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");
const modelSelect = document.querySelector("#model");

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = messageInput.value.trim();
    if (!message) return;

    const userMessage = document.createElement("div");
    userMessage.textContent = message;
    userMessage.className = "user-message";
    chatBox.appendChild(userMessage);

    messageInput.value = "";

    const loading = document.createElement("div");
    loading.textContent = "جاري التفكير...";
    loading.className = "ai-message";
    chatBox.appendChild(loading);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          model: modelSelect
            ? modelSelect.value
            : "@cf/qwen/qwen3.8-27b"
        })
      });

      const data = await response.json();

      loading.textContent = response.ok
        ? data.answer
        : data.error || "حدث خطأ";
    } catch (error) {
      loading.textContent = "تعذر الاتصال، حاول مرة أخرى.";
    }

    chatBox.scrollTop = chatBox.scrollHeight;
  });
}
