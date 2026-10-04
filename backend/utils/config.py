import os
from dotenv import load_dotenv

# Ensure env vars are loaded
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
DATABASE_URL = os.getenv("DATABASE_URL")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# Gemini model — configurable via env. Defaults to gemini-2.5-flash-lite
# (higher free-tier RPM). Set to gemini-2.5-flash for production usage.
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

# Validate critical properties on start
if not SUPABASE_URL:
    raise ValueError("Missing SUPABASE_URL environment variable.")
if not SUPABASE_KEY:
    raise ValueError("Missing SUPABASE_KEY environment variable.")
if not DATABASE_URL:
    raise ValueError("Missing DATABASE_URL environment variable.")

# Bucket details
SUPABASE_BUCKET_NAME = "documents"

# JWT Authentication Configuration
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "lifesphere_secure_jwt_secret_key_production_2026_v1_8e94a")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "43200")) # 30 days default

