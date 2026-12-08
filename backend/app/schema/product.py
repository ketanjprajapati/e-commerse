from datetime import datetime
from decimal import Decimal
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class CategoryBrief(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=5000)
    sku: str = Field(
        min_length=2,
        max_length=64,
        validation_alias=AliasChoices("sku", "SKU"),
    )
    category_id: int | None = Field(default=None, gt=0)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    stock_quantity: int = Field(
        default=0,
        ge=0,
        validation_alias=AliasChoices("stock_quantity", "stock"),
    )
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool = True


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=5000)
    sku: str | None = Field(
        default=None,
        min_length=2,
        max_length=64,
        validation_alias=AliasChoices("sku", "SKU"),
    )
    category_id: int | None = Field(default=None, gt=0)
    price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    stock_quantity: int | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("stock_quantity", "stock"),
    )
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class ProductResponse(BaseModel):
    id: int
    name: str
    description: str | None = None
    sku: str
    category_id: int | None = None
    category: CategoryBrief | None = None
    price: Decimal
    stock_quantity: int
    image_url: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
