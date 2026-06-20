from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime
from decimal import Decimal
from models import ReservationStatus, ParkingSpotStatus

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

class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone_nr: Optional[str] = None
    password: Optional[str] = None

class User(UserBase):
    id: int
    tokens: int
    loyalty_sessions: int
    created_at: datetime
    cars: List[Car] = []
    is_admin: Optional[bool] = False

    class Config:
        from_attributes = True

class BuyTokensRequest(BaseModel):
    amount: int


class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

class ParkingSpotBase(BaseModel):
    status: ParkingSpotStatus

class ParkingSpot(ParkingSpotBase):
    id: int

    class Config:
        from_attributes = True

class ParkingStatusResponse(BaseModel):
    total_spots: int
    occupied_spots: int
    blocked_spots: int
    available_spots: int

class ReservationBase(BaseModel):
    start_time: datetime
    end_time: datetime
    is_recurrent: bool = False
    name: Optional[str] = None

class ReservationCreate(ReservationBase):
    vehicle_id: Optional[int] = None # Optional, will default to the user's default car if not provided and they have only 1.
    spot_id: Optional[int] = None
    
class ReservationUpdate(BaseModel):
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    vehicle_id: Optional[int] = None
    spot_id: Optional[int] = None
    name: Optional[str] = None

class Reservation(ReservationBase):
    id: int
    user_id: int
    vehicle_id: int
    spot_id: int
    name: Optional[str] = None
    status: ReservationStatus
    created_at: datetime

    class Config:
        from_attributes = True

class AccessLogBase(BaseModel):
    entry_time: datetime
    exit_time: Optional[datetime] = None
    tokens_paid: Optional[int] = 0

class AccessLogCreate(BaseModel):
    vehicle_id: int

class AccessLog(AccessLogBase):
    id: int
    vehicle_id: int
    reservation_id: int

    class Config:
        from_attributes = True

class MockPaymentResponse(BaseModel):
    success: bool
    amount_paid: Decimal
    message: str
