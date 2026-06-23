import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# 1. Import the loader
from dotenv import load_dotenv 

# 2. Load the .env file
load_dotenv()

# Updated defaults to match your local MariaDB Docker container
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "password")  # Matches MARIADB_ROOT_PASSWORD
DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
DB_PORT = os.getenv("DB_PORT", "3306")
# Note: You must create this database inside MariaDB before running your app, 
# or change this to an existing database name.
DB_NAME = os.getenv("DB_NAME", "fastapi_db") 

# Using mariadb+pymysql dialect for clarity
SQLALCHEMY_DATABASE_URL = f"mariadb+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    # Optional pool configuration for local development stability
    pool_pre_ping=True 
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

print('PORTL ', DB_PORT)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

"""
docker run --name mariadb-local \
  -e MARIADB_ROOT_PASSWORD=password \
  -p 3306:3306 \
  -v mariadb_data:/var/lib/mysql \
  -d mariadb:latest
"""
# docker exec -it mariadb-local mariadb -u root -p