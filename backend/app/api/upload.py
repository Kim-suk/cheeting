import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile

from app.core.config import get_settings
from app.api.deps import get_current_user
from app.services.upload_service import UploadService


settings = get_settings()
router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/image")
async def upload_image(file: UploadFile = File(...), user=Depends(get_current_user)) -> dict:
    image_url = await UploadService.save_image(file)
    absolute_image_url = image_url if image_url.startswith("http") else f"{settings.backend_url}{image_url}"
    return {"image_url": image_url, "absolute_image_url": absolute_image_url, "uploaded_by": user.id}


@router.post("/file")
async def upload_file(file: UploadFile = File(...), user=Depends(get_current_user)) -> dict:
    file_url, file_name = await UploadService.save_file(file)
    absolute_file_url = file_url if file_url.startswith("http") else f"{settings.backend_url}{file_url}"
    return {
        "file_url": file_url,
        "file_name": file_name,
        "absolute_file_url": absolute_file_url,
        "uploaded_by": user.id
    }


@router.get("/gifs", dependencies=[Depends(get_current_user)])
async def search_gifs(q: str = Query(min_length=1, max_length=200)) -> dict:
    api_key = settings.giphy_api_key.strip()
    if not api_key:
        raise HTTPException(503, "GIF search is not configured")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                "https://api.giphy.com/v1/gifs/search",
                params={"api_key": api_key, "q": q, "limit": 20},
            )
            if response.status_code in (401, 403):
                raise HTTPException(502, "GIPHY rejected the API key")
            if response.status_code == 429:
                raise HTTPException(429, "GIPHY request limit reached. Please try again later.")
            response.raise_for_status()
            return {"data": response.json()["data"]}
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(502, "GIF search failed") from None
