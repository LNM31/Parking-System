# FastAPI App

## Setup

1. Create a virtual environment:
   ```bash
   python3 -m venv venv
   ```
2. Activate the virtual environment:
   ```bash
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure MySQL connection:
   Update the `SQLALCHEMY_DATABASE_URL` in `database.py` with your MySQL credentials.
   (Default is `mysql+pymysql://root:password@localhost:3306/fastapi_db`)

5. Run the app:
   ```bash
   uvicorn main:app --reload
   ```

## Database Initialization
The SQL commands to create the required tables are located in `db/init.sql`. You can run these commands in your MySQL client to set up the database tables correctly before running the app. Alternatively, the app uses SQLAlchemy `Base.metadata.create_all(bind=engine)` which will create the tables automatically if the database exists. To manually ensure it:
1. Access your MySQL shell
2. Run `source db/init.sql`
