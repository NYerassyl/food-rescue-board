from datetime import time

from pydantic import BaseModel, model_validator


class OpeningHours(BaseModel):
    opens_at: time
    closes_at: time

    @model_validator(mode="after")
    def check_hours(self) -> "OpeningHours":
        if self.opens_at == self.closes_at:
            raise ValueError("Opening and closing time must be different")
        return self


class Picture(BaseModel):
    image_key: str | None
    photo_url: str | None


class OrganizationResponse(BaseModel):
    id: int
    name: str
    opens_at: time | None
    closes_at: time | None
    is_open: bool | None
    active_offers: int
    pictures: list[Picture]
