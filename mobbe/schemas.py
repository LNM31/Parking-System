from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime

class CarBase(BaseModel):
    plate_nr: str
    mark: Optional[str] = None
    is_default: bool = False
    nickname: Optional[str] = None

class CarCreate(CarBase):
    pass

class CarUpdate(BaseModel):
    plate_nr: Optional[str] = None
    mark: Optional[str] = None
    is_default: Optional[bool] = None
    nickname: Optional[str] = None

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
    created_at: datetime
    cars: List[Car] = []

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
