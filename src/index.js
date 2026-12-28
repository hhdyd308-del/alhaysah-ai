


export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();
        const incoming = Array.isArray(body.messages) ? body.messages : [];
        const last = incoming[incoming.length - 1];
        const imageData = typeof body.imageData === "string"
          ? body.imageData
          : "";

        if (imageData && (
          imageData.length > 5500000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageData)
        )) {
          return Response.json(
            { error: "الصورة غير صالحة أو حجمها كبير." },
            { status: 400 }
          );
        }

        const allowedModels = [
          "@cf/qwen/qwen3.8-27b",
          "@cf/google/gemma-4-26b-a4b-it",
          "@cf/zai-org/glm-4.7-flash"
        ];

        const model = imageData
          ? "@cf/qwen/qwen3.8-27b"
          : (allowedModels.includes(body.model)
              ? body.model
              : "@cf/zai-org/glm-4.7-flash");

        const conversation = incoming
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-6)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 3000)
          }));

        if (
          !conversation.length ||
          conversation[conversation.length - 1].role !== "user"
        ) {
          return Response.json(
            { error: "اكتب رسالتك أولاً" },
            { status: 400 }
          );
        }

        if (imageData) {
          conversation[conversation.length - 1].content = [
            {
              type: "text",
              text: last?.content || "حلّل هذه الصورة واشرح ما تراه."
            },
            {
              type: "image_url",
              image_url: { url: imageData }
            }
          ];
        }

        const result = await env.AI.run(model, {
          messages: [
            {
              role: "system",
              content: `
أنت SwordGPT، مساعد ذكاء اصطناعي متقدم.

قواعد الإجابة:
- أجب باللغة التي يستخدمها المستخدم، واجعل إجاباتك واضحة ومفيدة.
- حلّل الصور بعناية ولا تتسرع في الاستنتاج.
- إذا كانت الصورة لشخصية خيالية من فيلم أو مسلسل أو أنمي أو لعبة، حاول تحديد الشخصية اعتمادًا على العلامات البصرية والسياق.
- إذا لم تكن متأكدًا من اسم الشخصية الخيالية، اذكر أنك غير متأكد ولا تخترع اسمًا.
- إذا كانت الصورة لشخص حقيقي، صف مظهره وملابسه وما يظهر في الصورة، لكن لا تحدد هويته أو تؤكد اسمه اعتمادًا على وجهه.
- يمكنك مناقشة معلومات عن ممثل أو مشهور إذا ذكر المستخدم اسمه بنفسه.
- لا تدّعِ أنك تعرف شخصًا لمجرد أن ملامحه تشبه شخصًا مشهورًا.
- لا تخترع تفاصيل غير ظاهرة في الصورة.
- إذا كانت الصورة غير واضحة، اطلب صورة أوضح.
- اقرأ النصوص الظاهرة في الصور عندما يطلب المستخدم ذلك.
- حافظ على سياق المحادثة السابقة.
- لا تقل إنك حللت صورة إذا لم تصلك صورة فعلًا.
`
            },
            ...conversation
          ],
          max_tokens: 1024,
          chat_template_kwargs: {
            enable_thinking: false
          }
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
          typeof result?.choices?.[0]?.text === "string"
        ) {
          answer = result.choices[0].text;
        } else if (Array.isArray(result?.content)) {
          answer = result.content
            .map(item =>
              typeof item === "string" ? item : item?.text || ""
            )
            .join("");
        }

        if (!answer.trim()) {
          return Response.json(
            { error: "لم يصل نص الرد من النموذج." },
            { status: 502 }
          );
        }

        return Response.json({
          response: answer.trim(),
          model
        });

      } catch (error) {
        return Response.json(
          {
            error:
              "خطأ من النموذج: " +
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
