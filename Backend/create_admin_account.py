
"""
Safely create the first MUGONEXT production administrator.
Does not create tables or overwrite existing accounts.
"""

from getpass import getpass
from datetime import datetime, timezone

from sqlalchemy import create_engine, func
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from app.constants import (
    AccountStatus,
    CompanyStatus,
    SubscriptionPlan,
    UserRole,
)
from app.core.security import hash_password
from app.models.company import Company
from app.models.user import User

# Import model modules so SQLAlchemy can resolve relationships.
import app.models.upload
import app.models.forecast
import app.models.recommendation
import app.models.chat_session
import app.models.chat_message


EMAIL = "authadmin@mugonext.com"


def main():
    print("\nMUGONEXT — Production Administrator Setup")
    print("Never paste your database URL or password into chat.\n")

    raw_url = getpass("Production DATABASE_URL (hidden): ").strip()
    if not raw_url:
        print("No database URL supplied. Nothing changed.")
        return

    try:
        url = make_url(raw_url)

        # Use the installed psycopg 3 driver for PostgreSQL URLs.
        if url.drivername in ("postgres", "postgresql"):
            url = url.set(drivername="postgresql+psycopg")

        print(f"\nDatabase host: {url.host}")
        print(f"Database name: {url.database}")
        print("\nCompare these with your Render environment settings.")

        if input("Does this match the database used by Render? Type YES: ").strip() != "YES":
            print("Stopped. Nothing changed.")
            return

        password = getpass("\nChoose a strong admin password (hidden): ")
        confirmation = getpass("Enter it again (hidden): ")

        if password != confirmation:
            print("Passwords do not match. Nothing changed.")
            return

        if len(password) < 12:
            print("Use a password with at least 12 characters.")
            return

        engine = create_engine(
            url,
            pool_pre_ping=True,
            connect_args={"connect_timeout": 10},
        )
        SessionLocal = sessionmaker(
            bind=engine,
            autoflush=False,
            expire_on_commit=False,
        )

        with SessionLocal() as db:
            # Confirm required tables exist before making changes.
            if not engine.dialect.has_table(engine.connect(), "companies"):
                print("Companies table is missing. Run/check migrations first.")
                return

            if not engine.dialect.has_table(engine.connect(), "users"):
                print("Users table is missing. Run/check migrations first.")
                return

            company_count = db.query(func.count(Company.id)).scalar()
            user_count = db.query(func.count(User.id)).scalar()

            if company_count != 0 or user_count != 0:
                print(
                    "Stopped: the database already contains company/user "
                    "records. No changes were made."
                )
                return

            now = datetime.now(timezone.utc)

            company = Company(
                name="MUGONEXT",
                slug="mugonext-platform-admin",
                email=EMAIL,
                country="Kenya",
                timezone="Africa/Nairobi",
                currency="KES",
                language="en",
                subscription_plan=SubscriptionPlan.FREE,
                status=CompanyStatus.TRIAL,
                is_active=True,
            )
            db.add(company)
            db.flush()

            user = User(
                first_name="MUGONEXT",
                last_name="Administrator",
                display_name="MUGONEXT Administrator",
                email=EMAIL,
                password_hash=hash_password(password),
                company_id=company.id,
                role=UserRole.OWNER,
                account_status=AccountStatus.ACTIVE,
                email_verified_at=now,
                password_changed_at=now,
                password_reset_required=False,
            )
            db.add(user)
            db.commit()

            print("\nAdministrator account created successfully.")
            print(f"Login email: {EMAIL}")
            print("Role: OWNER")
            print("Status: ACTIVE")
            print("Password and database URL were not displayed.")

        engine.dispose()

    except Exception as exc:
        # Avoid printing exception details that might expose connection secrets.
        print("\nSetup failed. The transaction should have been rolled back.")
        print(f"Error type: {type(exc).__name__}")
        print("No credentials were printed. Check the backend configuration and logs.")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
