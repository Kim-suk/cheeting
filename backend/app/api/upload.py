from fastapi import APIRouter, Depends, File, Request, UploadFile

from app.api.deps import get_current_user
from app.services.upload_service import UploadService


router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/image")
async def upload_image(request: Request, file: UploadFile = File(...), user=Depends(get_current_user)) -> dict:
    image_url = await UploadService.save_image(file)
    absolute_image_url = image_url if image_url.startswith("http") else f"{str(request.base_url).rstrip('/')}{image_url}"
    return {"image_url": image_url, "absolute_image_url": absolute_image_url, "uploaded_by": user.id}


@router.post("/file")
async def upload_file(request: Request, file: UploadFile = File(...), user=Depends(get_current_user)) -> dict:
    file_url, file_name = await UploadService.save_file(file)
    absolute_file_url = file_url if file_url.startswith("http") else f"{str(request.base_url).rstrip('/')}{file_url}"
    return {
        "file_url": file_url,
        "file_name": file_name,
        "absolute_file_url": absolute_file_url,
        "uploaded_by": user.id
    }
