
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!body.message || typeof body.message !== "string") {
          return Response.json(
            { error: "اكتب رسالتك أولاً" },
            { status: 400 }
          );
        }

        if (body.message.length > 12000) {
          return Response.json(
            { error: "الرسالة طويلة جدًا" },
            { status: 400 }
          );
        }

        const result = await env.AI.run(
          "@cf/qwen/qwen3.8-27b",
          {
            messages: [
              {
                role: "system",
                content: "أنت مساعد ذكاء اصطناعي تتحدث العربية وتجيب بوضوح."
              },
              {
                role: "user",
                content: body.message
              }
            ]
          }
        );

        return Response.json({
          answer: result.response
        });

      } catch (error) {
        return Response.json(
          { error: "حدث خطأ أثناء الاتصال بالنموذج" },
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

