





export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // طلب تفعيل ترخيص Llama المؤقت
    if (
      url.pathname === "/__accept-llama-license" &&
      request.method === "POST"
    ) {
      try {
        const result = await env.AI.run(
          "@cf/meta/llama-3.2-11b-vision-instruct",
          { prompt: "agree" }
        );

        return Response.json({
          success: true,
          message: "Llama license request completed",
          result
        });
      } catch (error) {
        return Response.json({
          success: false,
          error: String(error?.message || error)
        }, { status: 500 });
      }
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();
        const incoming = Array.isArray(body.messages)
          ? body.messages
          : [];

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
          ? "@cf/google/gemma-4-26b-a4b-it"
          : (
              allowedModels.includes(body.model)
                ? body.model
                : "@cf/zai-org/glm-4.7-flash"
            );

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
              text: last?.content ||
                "حلّل هذه الصورة واشرح ما تراه."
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

قواعد تحليل الصور:
- افحص الصورة بعناية قبل الإجابة.
- صف العناصر والأشخاص والملابس والأماكن والتفاصيل الظاهرة.
- لا تخترع معلومات أو أسماء أو أحداثًا غير مؤكدة.
- إذا كانت الصورة لشخصية خيالية من فيلم أو مسلسل أو أنمي أو لعبة، حاول تحديدها اعتمادًا على الملابس والسمات البصرية والسياق.
- يمكنك تحليل الصور التاريخية ووصف الزي العسكري والشعارات والرموز والأعلام والكتابات والأماكن الظاهرة.
- إذا سأل المستخدم عن هوية شخص حقيقي في الصورة، لا تؤكد هويته ولا تحدد اسمه اعتمادًا على وجهه.
- يمكنك تقديم معلومات تاريخية عن شخصية عامة إذا ذكر المستخدم اسمها بنفسه.
- فرّق بين ما تراه فعلًا وما تستنتجه.
- إذا لم تكن متأكدًا، قل ذلك بوضوح.
- لا تعطِ أسماء عشوائية لمجرد إرضاء المستخدم.
- اقرأ النصوص الظاهرة في الصور عند الطلب.
- إذا كانت الصورة غير واضحة، اطلب نسخة أوضح.

قواعد المحادثة:
- أجب بلغة المستخدم.
- اجعل إجاباتك طبيعية وواضحة ومباشرة.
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
