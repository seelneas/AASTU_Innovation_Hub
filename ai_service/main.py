from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from routers import audit, guide, opportunities

app = FastAPI(
    title="AASTU Innovation Hub — AI Service",
    description="AI microservice for mentor audits and innovator guide chat.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:8000",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(audit.router, prefix="/audit", tags=["Innovation Audit"])
app.include_router(guide.router, prefix="/guide", tags=["Innovator Guide"])
app.include_router(opportunities.router, prefix="/opportunities", tags=["Opportunities Scraper"])


@app.get("/", tags=["Health"])
async def root():
    return {
        "service": "AASTU Innovation Hub AI Service",
        "status": "running",
        "model": os.getenv("GEMINI_MODEL", "gemini-1.5-flash"),
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok"}
