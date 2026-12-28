
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();

        const allowedModels = [
          "@cf/qwen/qwen3.8-27b",
          "@cf/google/gemma-4-26b-a4b-it",
          "@cf/zai-org/glm-4.7-flash"
        ];

        const model = allowedModels.includes(body.model)
          ? body.model
          : "@cf/qwen/qwen3.8-27b";

        let conversation = [];

        if (Array.isArray(body.messages)) {
          conversation = body.messages
            .filter(item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
            )
            .slice(-12)
            .map(item => ({
              role: item.role,
              content: item.content.slice(0, 4000)
            }));
        } else if (
          typeof body.message === "string" &&
          body.message.trim()
        ) {
          conversation = [{
            role: "user",
            content: body.message.slice(0, 4000)
          }];
        }

        if (
          conversation.length === 0 ||
          conversation[conversation.length - 1].role !== "user"
        ) {
          return Response.json(
            { error: "اكتب رسالتك أولاً" },
            { status: 400 }
          );
        }

        const result = await env.AI.run(model, {
          messages: [
            {
              role: "system",
              content: "أنت مساعد ذكي تتحدث العربية بوضوح، وتفهم سياق المحادثة السابقة وتجيب بناءً عليه."
            },
            ...conversation
          ],
          max_tokens: 1024
        });

        const answer =
          result.response ||
          result.choices?.[0]?.message?.content ||
          "النموذج لم يُرجع نصًا.";

        return Response.json({ answer });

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

