export default {
async fetch(request, env) {
const url = new URL(request.url);

if (url.pathname === "/api/chat" && request.method === "POST") {
  try {
    const body = await request.json();
    if (!body.message || typeof body.message !== "string") {
      return Response.json(
        { error: "اكتب رسالتك أولاً" },
        { status: 400 }
      );
    }
    const result = await env.AI.run(
      "@cf/qwen/qwen3.8-27b",
      {
        messages: [
          {
            role: "system",
            content: "أنت مساعد ذكي تتحدث العربية بوضوح."
          },
          {
            role: "user",
            content: body.message
          }
        ],
        max_tokens: 1024
      }
    );
    return Response.json({
    answer: result.response || result.choices?.[0]?.message?.content || "النموذج لم يُرجع نصًا."
    });
  } catch (error) {
    return Response.json(
      {
        error: "خطأ من النموذج: " + String(error).slice(0, 300)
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
