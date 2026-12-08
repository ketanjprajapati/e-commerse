from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

OrderStatusType = Literal[
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
]

PaymentStatusType = Literal[
    "unpaid",
    "paid",
    "refunded",
    "failed",
]


class OrderItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=10000)


class OrderCreate(BaseModel):
    customer_id: int = Field(gt=0)
    items: list[OrderItemCreate] = Field(min_length=1)
    discount: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    tax_rate: Decimal | None = Field(default=None, ge=0, le=1, max_digits=5, decimal_places=4)
    payment_status: PaymentStatusType = "unpaid"
    notes: str | None = Field(default=None, max_length=2000)


class OrderStatusUpdate(BaseModel):
    status: OrderStatusType
    payment_status: PaymentStatusType | None = None


class OrderCancelRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=500)


class OrderCustomerBrief(BaseModel):
    id: int
    name: str
    email: str
    phone: str | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderProductBrief(BaseModel):
    id: int
    name: str
    sku: str
    image_url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    product: OrderProductBrief | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: int
    customer_id: int
    user_id: int | None = None
    order_number: str
    subtotal: Decimal
    tax: Decimal
    discount: Decimal
    total_amount: Decimal
    status: str
    payment_status: str
    notes: str | None = None
    stock_restored: bool
    created_at: datetime
    updated_at: datetime
    customer: OrderCustomerBrief | None = None
    items: list[OrderItemResponse]

    model_config = ConfigDict(from_attributes=True)
