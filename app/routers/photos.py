from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services import photo_service

router = APIRouter(prefix="/api/photos", tags=["Photos"])


@router.get("/{photo_id}", response_class=Response)
def get_photo(photo_id: int, db: Session = Depends(get_db)) -> Response:
    return Response(
        content=photo_service.get_photo(db, photo_id),
        media_type="image/jpeg",
        headers={
            # A new upload gets a new id, so browsers may keep this copy.
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )
