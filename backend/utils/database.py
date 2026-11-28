import os
import logging
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool
from sqlalchemy.orm import declarative_base, sessionmaker
from fastapi import HTTPException

logger = logging.getLogger(__name__)

# 1. Load the environment variables from the .env file
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise ValueError(
        "CRITICAL ERROR: DATABASE_URL environment variable is missing in the .env file."
    )

try:
    # 2. Initialize the SQLAlchemy Engine.
    # pool_pre_ping=True: Executes a quick test query (ping) before checking out a connection,
    # ensuring stale/dropped connections are recycled automatically.
    # pool_size: The number of persistent connections to keep in the pool.
    # max_overflow: The maximum number of temporary connections allowed beyond pool_size.
    engine = create_engine(
        DATABASE_URL,
        poolclass=NullPool,
        connect_args={"connect_timeout": 10},  # Fail fast on DNS/network issues
    )

    # 3. Create the session maker (factory)
    # autocommit=False: Ensures database transactions must be committed explicitly.
    # autoflush=False: Prevents SQLAlchemy from sending query changes to the DB before committing.
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    # 4. Create the declarative Base class for ORM Models
    Base = declarative_base()

except Exception as e:
    logger.critical(f"Failed to initialize database engine: {e}")
    raise e


# 5. Dependency Injector function for route handlers
def get_db():
    """
    Generates a new database session, yields it to the calling route,
    and guarantees its closure upon request completion, even if errors occur.
    Raises a clean HTTP 503 instead of an unhandled 500 traceback when the
    database host is unreachable (e.g., Supabase project paused, DNS failure).
    """
    try:
        db = SessionLocal()
    except Exception as e:
        logger.error(f"[DB] Failed to open database session: {e}")
        raise HTTPException(
            status_code=503,
            detail=(
                "Database connection unavailable. "
                "If using Supabase, ensure the project is active and not paused. "
                f"Detail: {type(e).__name__}"
            ),
        )

    try:
        yield db
    except Exception as e:
        # Surface DB errors during request as clean 503 instead of raw 500 traceback
        db.rollback()
        if "could not translate host name" in str(e) or "No such host" in str(e) or "connection refused" in str(e).lower():
            logger.error(f"[DB] Database host unreachable during request: {e}")
            raise HTTPException(
                status_code=503,
                detail=(
                    "Database host is unreachable. "
                    "If using Supabase Free tier, your project may be paused — "
                    "visit supabase.com/dashboard to restore it."
                ),
            )
        raise
    finally:
        db.close()

