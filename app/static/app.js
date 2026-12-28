const chatForm = document.querySelector("#chat");
const messageInput = document.querySelector("#message");
const chatBox = document.querySelector("#conversation");

if (chatForm && messageInput && chatBox) {
  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();
