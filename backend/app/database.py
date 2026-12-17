import os
from urllib.parse import quote_plus
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# ================================
# ENV VARIABLES
# ================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SQLITE_PATH = os.path.join(BASE_DIR, "ngo_allocation.db")

db_user = os.getenv("DB_USER")
db_password = quote_plus(os.getenv("DB_PASSWORD", ""))
db_host = os.getenv("DB_HOST")
db_name = os.getenv("DB_NAME")

# ================================
# DATABASE URL
# ================================

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    if db_user and db_host and db_name:
        DATABASE_URL = (
            f"mysql+pymysql://{db_user}:{db_password}"
            f"@{db_host}/{db_name}"
        )
    else:
        DATABASE_URL = f"sqlite:///{DEFAULT_SQLITE_PATH}"

# ================================
# ENGINE
# ================================

engine_kwargs = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(DATABASE_URL, **engine_kwargs)

if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

# ================================
# BASE CLASS
# ================================

Base = declarative_base()

# ================================
# SESSION
# ================================

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# ================================
# DB DEPENDENCY
# ================================

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()