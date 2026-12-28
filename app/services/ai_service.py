import os
import httpx

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://ollama:11434")
MODELS = [
    {"id": "qwen3:4b", "name": "Qwen3 4B"},
    {"id": "deepseek-r1:7b", "name": "DeepSeek R1 7B"},
    {"id": "gpt-oss:20b", "name": "gpt-oss 20B"},
    {"id": "mistral:7b", "name": "Mistral 7B"},
]

async def chat(model: str, message: str) -> str:
    if model not in [m["id"] for m in MODELS]:
        raise ValueError("النموذج غير معروف")
    async with httpx.AsyncClient(timeout=180) as client:
        response = await client.post(
            f"{OLLAMA_URL}/api/chat",
            json={"model": model, "messages": [{"role": "user", "content": message}], "stream": False},
        )
        response.raise_for_status()
        return response.json()["message"]["content"]
