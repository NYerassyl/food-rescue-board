from app.routers.auth import router as auth_router
from app.routers.offers import router as offers_router
from app.routers.organizations import router as organizations_router
from app.routers.photos import router as photos_router
from app.routers.reservations import router as reservations_router

__all__ = ["auth_router", "offers_router", "organizations_router", "photos_router", "reservations_router"]
