from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import config, intelligence, media, profile, trips

settings = get_settings()

app = FastAPI(
    title="Trip Genie AI API",
    version="2.0.0",
    description="AI-Powered Personalized Travel Planner & Intelligence Backend",
)

allowed_origins = [
    origin
    for origin in [
        settings.frontend_url.rstrip("/"),
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]
    if origin
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(config.router)
app.include_router(trips.router)
app.include_router(profile.router)
app.include_router(intelligence.router)
app.include_router(media.router)


@app.get("/")
async def root():
    return {"message": "Trip Genie AI Backend is running", "docs": "/docs"}
