from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_organization
from app.models.user import User
from app.schemas.organization import OpeningHours, OrganizationResponse
from app.services import organization_service

router = APIRouter(prefix="/api/organizations", tags=["Organizations"])


@router.get("", response_model=list[OrganizationResponse])
def list_organizations(db: Session = Depends(get_db)) -> list[OrganizationResponse]:
    return organization_service.list_organizations(db)


@router.put("/me/hours", response_model=OrganizationResponse)
def update_my_hours(
    payload: OpeningHours,
    current_user: User = Depends(require_organization),
    db: Session = Depends(get_db),
) -> OrganizationResponse:
    return organization_service.update_hours(db, current_user, payload)


@router.get("/{organization_id}", response_model=OrganizationResponse)
def get_organization(organization_id: int, db: Session = Depends(get_db)) -> OrganizationResponse:
    return organization_service.get_organization(db, organization_id)
