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
    created_at: datetime
    cars: List[Car] = []
    is_admin: Optional[bool] = False

    class Config:
        from_attributes = True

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
    is_recurrent: bool = False

class ReservationCreate(ReservationBase):
    vehicle_id: Optional[int] = None # Optional, will default to the user's default car if not provided and they have only 1.
    
class ReservationUpdate(BaseModel):
    status: ReservationStatus

class Reservation(ReservationBase):
    id: int
    user_id: int
    vehicle_id: int
    spot_id: int
    status: ReservationStatus
    created_at: datetime

    class Config:
        from_attributes = True

class AccessLogBase(BaseModel):
    entry_time: datetime
    exit_time: Optional[datetime] = None
    amount_paid: Optional[Decimal] = Decimal('0.00')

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
