import secrets
from pathlib import Path
from urllib.parse import quote

import httpx
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings


settings = get_settings()


class UploadService:
    @staticmethod
    async def _store_upload(filename: str, content: bytes, content_type: str | None) -> str:
        if settings.supabase_url or settings.supabase_service_role_key:
            if not settings.supabase_url or not settings.supabase_service_role_key:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Cloud file storage is not fully configured",
                )

            bucket = quote(settings.supabase_storage_bucket, safe="")
            object_name = quote(filename, safe=".-_")
            supabase_url = settings.supabase_url.rstrip("/")
            object_url = f"{supabase_url}/storage/v1/object/{bucket}/{object_name}"
            headers = {
                "apikey": settings.supabase_service_role_key,
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
                "Content-Type": content_type or "application/octet-stream",
                "x-upsert": "false",
            }
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    response = await client.post(object_url, content=content, headers=headers)
                    response.raise_for_status()
            except httpx.HTTPError as exc:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Failed to store uploaded file",
                ) from exc

            return f"{supabase_url}/storage/v1/object/public/{bucket}/{object_name}"

        upload_dir = Path(settings.upload_dir).resolve()
        upload_dir.mkdir(parents=True, exist_ok=True)
        (upload_dir / filename).write_bytes(content)
        return f"/uploads/{filename}"

    @staticmethod
    async def save_image(file: UploadFile) -> str:
        suffix = Path(file.filename or "").suffix.lower()
        if suffix not in settings.allowed_image_extension_set:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file extension")
        if file.content_type and not file.content_type.startswith("image/"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file type")

        content = await file.read()
        if len(content) > settings.max_upload_size:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File exceeds size limit")

        filename = f"{secrets.token_hex(16)}{suffix}"
        return await UploadService._store_upload(filename, content, file.content_type)

    @staticmethod
    async def save_file(file: UploadFile) -> tuple[str, str]:
        suffix = Path(file.filename or "").suffix.lower()
        if suffix not in settings.allowed_file_extension_set:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported file extension")

        content = await file.read()
        if len(content) > settings.max_upload_size:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File exceeds size limit")

        filename = f"{secrets.token_hex(16)}{suffix}"
        file_url = await UploadService._store_upload(filename, content, file.content_type)
        return file_url, file.filename or filename