import getpass
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

database_url = getpass.getpass(
    "Enter your PRODUCTION database URL (input hidden): "
).strip()

if not database_url:
    raise SystemExit("No database URL entered. Nothing was changed.")

if database_url.startswith("postgres://"):
    database_url = "postgresql+psycopg://" + database_url[len("postgres://"):]
elif database_url.startswith("postgresql://"):
    database_url = "postgresql+psycopg://" + database_url[len("postgresql://"):]

engine = create_engine(database_url, pool_pre_ping=True)
Session = sessionmaker(bind=engine)

try:
    from app.models.user import User

    with Session() as db:
        user = (
            db.query(User)
            .filter(User.email.ilike("authadmin@mugonext.com"))
            .first()
        )

        if user is None:
            print("\nRESULT: No matching account found in this database.")
        else:
            print("\nRESULT: Account found.")
            print("Email:", user.email)
            print("Role:", user.role)
            print("Account status:", user.account_status)
            print("Email verified:", user.email_verified_at is not None)
            print("Deleted:", user.deleted_at is not None)
            print("Failed login attempts:", user.failed_login_attempts)
            print("Locked until:", user.locked_until)
            print("Company assigned:", user.company_id is not None)
finally:
    engine.dispose()
