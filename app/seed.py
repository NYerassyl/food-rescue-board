from datetime import datetime, time, timedelta, timezone

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.offer import Offer
from app.models.reservation import Reservation
from app.models.user import User


# title, owner, picture, category, pickup location, portions, hours left, description,
# original price, sale price (0 = free), cooked hours ago
DEMO_OFFERS = [
    ("Plov", "cafeteria", "plov", "Meal", "Main Canteen, Counter B", 10, 6,
     "Rice with beef, carrots and whole garlic. Packed in takeaway boxes.",
     2200, 900, 2),
    ("Lagman", "cafeteria", "lagman", "Meal", "Main Canteen, Counter A", 8, 3,
     "Fried noodles with beef, peppers and sesame.",
     2000, 800, 3),
    ("Beshbarmak", "cafeteria", "beshbarmak", "Meal", "Activity Center, Room 104", 12, 9,
     "Boiled meat on wide noodles with onion and potatoes.",
     3500, 1400, 4),
    ("Kuyrdak", "cafeteria", "kuyrdak", "Meal", "Dormitory 2, Common Kitchen", 6, 5,
     "Fried meat with potatoes, red onion and dill.",
     2800, 1200, 2),
    ("Sushi", "sushi", "sushi", "Snacks", "Library Cafe, Ground Floor", 9, 2,
     "Assorted rolls with sauces, in closed boxes.",
     3200, 1300, 3),
    ("Pizza", "bakery", "pizza", "Snacks", "IT Building, Room 210", 16, 4,
     "Slices with mozzarella, ham, olives and basil.",
     900, 300, 1),
    ("Sendvich", "bakery", "sendvich", "Snacks", "Engineering Block, Lobby Desk", 5, 24,
     "Toasted bread with crispy chicken, cheese and tomato.",
     1500, 0, 5),
    ("Lagman (expired demo)", "cafeteria", "lagman", "Meal", "Main Canteen, Counter A", 4, -2,
     "Past its pickup deadline, shows that expired offers cannot be reserved.",
     2000, 800, 8),
]

DEMO_RESERVATIONS = {
    "Plov": ("customer1", 3, "reserved"),
    "Sushi": ("customer2", 2, "collected"),
    "Pizza": ("customer2", 5, "reserved"),
}


def seed_demo_data() -> None:
    db = SessionLocal()
    try:
        demo_users = [
            ("cafeteria@example.com", "Campus Cafeteria Demo", "organization", time(8), time(21)),
            ("bakery@example.com", "Campus Bakery Demo", "organization", time(9), time(20)),
            ("sushi@example.com", "Sushi Corner Demo", "organization", time(11), time(23)),
            ("customer1@example.com", "Amina Demo", "customer", None, None),
            ("customer2@example.com", "Timur Demo", "customer", None, None),
        ]

        users_by_email: dict[str, User] = {}
        for email, full_name, role, opens_at, closes_at in demo_users:
            user = db.scalar(select(User).where(User.email == email))
            if user is None:
                user = User(
                    email=email,
                    full_name=full_name,
                    password_hash=hash_password("DemoPass123!"),
                )
                db.add(user)
            user.role = role
            if user.opens_at is None:
                user.opens_at, user.closes_at = opens_at, closes_at
            db.flush()
            users_by_email[email] = user

        now = datetime.now(timezone.utc)
        for (
            title, owner, image_key, category, location, total, hours, description,
            original_price, price, cooked_hours_ago,
        ) in DEMO_OFFERS:
            prepared_at = now - timedelta(hours=cooked_hours_ago)
            offer = db.scalar(select(Offer).where(Offer.title == title))
            if offer is not None:
                # Re-running the seed before a demo revives offers that ran out of time.
                if hours > 0 and offer.pickup_deadline <= now:
                    offer.pickup_deadline = now + timedelta(hours=hours)
                    offer.prepared_at = prepared_at
                if offer.original_price == 0:
                    offer.original_price, offer.price = original_price, price
                    offer.prepared_at = min(prepared_at, offer.pickup_deadline - timedelta(hours=3))
                continue
            offer = Offer(
                owner_id=users_by_email[f"{owner}@example.com"].id,
                title=title,
                description=description,
                image_key=image_key,
                category=category,
                pickup_location=location,
                original_price=original_price,
                price=price,
                prepared_at=prepared_at,
                total_portions=total,
                available_portions=total,
                pickup_deadline=now + timedelta(hours=hours),
            )
            db.add(offer)
            db.flush()

            if title in DEMO_RESERVATIONS:
                customer, portions, status = DEMO_RESERVATIONS[title]
                offer.available_portions -= portions
                db.add(
                    Reservation(
                        offer_id=offer.id,
                        user_id=users_by_email[f"{customer}@example.com"].id,
                        portions=portions,
                        unit_price=price,
                        status=status,
                        collected_at=now if status == "collected" else None,
                    )
                )

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()
    print("Demo data seeded successfully.")
