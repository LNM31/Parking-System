from pydantic import BaseModel, EmailStr
from typing import List, Optional

class CarBase(BaseModel):
    plate_nr: str
    mark: str
    parking_spot: Optional[int] = None

class CarCreate(CarBase):
    pass

class CarUpdate(BaseModel):
    plate_nr: Optional[str] = None
    mark: Optional[str] = None
    parking_spot: Optional[int] = None

class Car(CarBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True

class UserBase(BaseModel):
    name: str
    email: EmailStr
    phone_nr: str

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: int
    is_premium: bool
    cars: List[Car] = []

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
