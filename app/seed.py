from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.offer import Offer
from app.models.reservation import Reservation
from app.models.user import User


# title, owner, picture, category, pickup location, portions, hours left, description
DEMO_OFFERS = [
    ("Evening Plov Portions", "cafeteria", "plov", "Meal", "Main Canteen, Counter B", 10, 6,
     "Fresh demo cafeteria lunch trays packaged in sealed takeaway boxes."),
    ("Assorted Croissants & Buns", "bakery", "croissant", "Bakery", "Library Cafe, Ground Floor", 8, 4,
     "Unsold afternoon pastries from the campus coffee corner (demo item)."),
    ("Greek Salad Bowls", "cafeteria", "salad", "Produce", "Activity Center, Room 104", 6, 12,
     "Chilled vegetable salad containers prepared for today's event (demo)."),
    ("Grilled Chicken Wraps", "bakery", "sandwich", "Snacks", "Engineering Block, Lobby Desk", 5, 24,
     "Individually wrapped snack portions left after seminar break (demo)."),
    ("Tomato Pasta Boxes", "cafeteria", "pasta", "Meal", "Main Canteen, Counter A", 12, 5,
     "Vegetarian pasta in sealed boxes from the lunch service (demo)."),
    ("Pumpkin Soup Cups", "cafeteria", "soup", "Meal", "Dormitory 2, Common Kitchen", 9, 3,
     "Warm pumpkin soup in lidded cups (demo item)."),
    ("Pizza Slices After Hackathon", "bakery", "pizza", "Snacks", "IT Building, Room 210", 16, 2,
     "Untouched slices left after the club hackathon (demo)."),
    ("Fresh Sourdough Loaves", "bakery", "bread", "Bakery", "Campus Bakery Window", 4, 20,
     "Whole loaves baked this morning (demo item)."),
    ("Seasonal Fruit Baskets", "cafeteria", "fruit", "Produce", "Atrium Information Desk", 7, 30,
     "Apples, oranges and bananas from the conference table (demo)."),
    ("Berry Yogurt Cups", "cafeteria", "yogurt", "Dairy", "Sports Hall Entrance", 14, 8,
     "Chilled yogurt with berries in sealed cups (demo)."),
    ("Fruit Lemonade Bottles", "bakery", "drinks", "Beverages", "Library Cafe, Ground Floor", 20, 10,
     "Homemade lemonade left from the open day (demo)."),
    ("Mixed Surprise Food Box", "cafeteria", "box", "Other", "Main Canteen, Counter B", 5, 7,
     "A box with a mix of today's leftover items (demo)."),
    ("Morning Oatmeal Cups (Expired Demo)", "cafeteria", "yogurt", "Dairy", "Main Canteen, Counter A", 4, -2,
     "Past-deadline sample offer to demonstrate expired booking rejection."),
]

DEMO_RESERVATIONS = {
    "Evening Plov Portions": ("customer1", 3, "reserved"),
    "Assorted Croissants & Buns": ("customer2", 2, "collected"),
    "Pizza Slices After Hackathon": ("customer2", 5, "reserved"),
    "Berry Yogurt Cups": ("customer1", 2, "collected"),
}


def seed_demo_data() -> None:
    db = SessionLocal()
    try:
        demo_users = [
            ("cafeteria@example.com", "Campus Cafeteria Demo", "organization"),
            ("bakery@example.com", "Campus Bakery Demo", "organization"),
            ("customer1@example.com", "Amina Demo", "customer"),
            ("customer2@example.com", "Timur Demo", "customer"),
        ]

        users_by_email: dict[str, User] = {}
        for email, full_name, role in demo_users:
            user = db.scalar(select(User).where(User.email == email))
            if user is None:
                user = User(
                    email=email,
                    full_name=full_name,
                    password_hash=hash_password("DemoPass123!"),
                )
                db.add(user)
            user.role = role
            db.flush()
            users_by_email[email] = user

        now = datetime.now(timezone.utc)
        for title, owner, image_key, category, location, total, hours, description in DEMO_OFFERS:
            offer = db.scalar(select(Offer).where(Offer.title == title))
            if offer is not None:
                # Re-running the seed before a demo revives offers that ran out of time.
                if hours > 0 and offer.pickup_deadline <= now:
                    offer.pickup_deadline = now + timedelta(hours=hours)
                continue
            offer = Offer(
                owner_id=users_by_email[f"{owner}@example.com"].id,
                title=title,
                description=description,
                image_key=image_key,
                category=category,
                pickup_location=location,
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
