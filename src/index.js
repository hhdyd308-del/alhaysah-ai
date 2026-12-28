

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
          : "@cf/zai-org/glm-4.7-flash";

        const conversation = Array.isArray(body.messages)
          ? body.messages
              .filter(item =>
                item &&
                ["user", "assistant"].includes(item.role) &&
                typeof item.content === "string"
              )
              .slice(-6)
              .map(item => ({
                role: item.role,
                content: item.content.slice(0, 3000)
              }))
          : [];

        if (
          !conversation.length ||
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
              content: "أنت SwordGPT، مساعد ذكي. أجب بالعربية بوضوح واختصار، ووسّع الإجابة إذا طلب المستخدم ذلك."
            },
            ...conversation
          ],
          max_tokens: 512
        });

        let answer = "";

        if (typeof result === "string") {
          answer = result;
        } else if (typeof result?.response === "string") {
          answer = result.response;
        } else if (
          typeof result?.choices?.[0]?.message?.content === "string"
        ) {
          answer = result.choices[0].message.content;
        } else if (
          Array.isArray(result?.content)
        ) {
          answer = result.content
            .map(item => typeof item === "string" ? item : item?.text || "")
            .join("");
        }

        if (!answer.trim()) {
          return Response.json(
            {
              error: "لم أتمكن من استخراج نص الرد.",
              format: result && typeof result === "object"
                ? Object.keys(result)
                : typeof result
            },
            { status: 502 }
          );
        }

        return Response.json({ response: answer });

      } catch (error) {
        return Response.json(
          {
            error: "خطأ من النموذج: " +
              String(error?.message || error).slice(0, 300)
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
