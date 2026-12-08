
from getpass import getpass
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

def main():
    database_url = getpass("Paste the PRODUCTION DATABASE_URL (hidden): ").strip()

    if not database_url:
        print("No database URL provided.")
        return

    try:
        url = make_url(database_url)
        print(f"\nDatabase host: {url.host}")
        print(f"Database name: {url.database}")
        print("Password: hidden")

        confirm = input(
            "\nHave you confirmed this matches Render's DATABASE_URL? Type YES: "
        ).strip()

        if confirm != "YES":
            print("Stopped without connecting. Confirm the database first.")
            return

        engine = create_engine(
            database_url,
            pool_pre_ping=True,
            connect_args={"connect_timeout": 10},
        )

        with engine.connect() as connection:
            inspector = inspect(connection)
            tables = set(inspector.get_table_names())

            print("\n--- Table check ---")
            for table_name in ("companies", "users"):
                print(
                    f"{table_name}: "
                    f"{'FOUND' if table_name in tables else 'NOT FOUND'}"
                )

            if "companies" in tables:
                rows = connection.execute(text("""
                    SELECT id, name, slug, status, is_active
                    FROM companies
                    ORDER BY created_at
                    LIMIT 20
                """)).mappings().all()

                print("\n--- Companies (up to 20) ---")
                if not rows:
                    print("No companies found.")
                for row in rows:
                    print(dict(row))

            if "users" in tables:
                columns = {c["name"] for c in inspector.get_columns("users")}
                needed = {
                    "id", "email", "role", "account_status",
                    "email_verified_at", "company_id", "deleted_at"
                }

                if needed.issubset(columns):
                    rows = connection.execute(text("""
                        SELECT id, email, role, account_status,
                               email_verified_at, company_id, deleted_at
                        FROM users
                        ORDER BY created_at
                        LIMIT 30
                    """)).mappings().all()

                    print("\n--- Users (up to 30; no password hashes) ---")
                    if not rows:
                        print("No users found.")
                    for row in rows:
                        print(dict(row))
                else:
                    print("\nUser table columns differ from expected.")
                    print("Available columns:", ", ".join(sorted(columns)))

        engine.dispose()
        print("\nInspection complete. No records were changed.")

    except Exception as exc:
        print(f"\nInspection failed: {type(exc).__name__}: {exc}")
        print("Check the URL and database connectivity. Do not share credentials.")

if __name__ == "__main__":
    main()
