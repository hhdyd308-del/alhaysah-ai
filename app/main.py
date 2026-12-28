from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from app.services.ai_service import chat, MODELS

app = FastAPI(title="ذكاء اصطناعي للحيصه")
app.mount("/static", StaticFiles(directory="app/static"), name="static")

class ChatRequest(BaseModel):
    model: str = "qwen3:4b"
    message: str = Field(min_length=1, max_length=12000)

@app.get("/")
def home():
    return FileResponse("app/static/index.html")

@app.get("/api/models")
def models():
    return {"models": MODELS}

@app.post("/api/chat")
async def send_chat(body: ChatRequest):
    try:
        answer = await chat(body.model, body.message)
        return {"answer": answer}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"تعذر الاتصال بالنموذج: {exc}")
