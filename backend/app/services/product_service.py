from decimal import Decimal
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.exceptions import AppException
from app.models.category import Category
from app.models.order import OrderItem
from app.models.product import Product
from app.schema.common import PaginatedResponse
from app.schema.product import ProductCreate, ProductResponse, ProductUpdate


def create_product(db: Session, data: ProductCreate) -> Product:
    normalized_sku = data.sku.strip().upper()
    existing = db.scalar(select(Product).where(Product.sku == normalized_sku))
    if existing:
        raise AppException("Product SKU already exists", status_code=409, code="SKU_EXISTS")

    if data.category_id is not None:
        category = db.get(Category, data.category_id)
        if not category:
            raise AppException("Category not found", status_code=404, code="CATEGORY_NOT_FOUND")

    product = Product(
        name=data.name.strip(),
        description=data.description.strip() if data.description else None,
        sku=normalized_sku,
        category_id=data.category_id,
        price=data.price,
        stock_quantity=data.stock_quantity,
        image_url=data.image_url.strip() if data.image_url else None,
        is_active=data.is_active,
    )
    db.add(product)
    db.commit()
    return get_product(db, product.id)


def list_products(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    category_id: int | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    stock_status: str | None = None,
    is_active: bool | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> PaginatedResponse[ProductResponse]:
    stmt = select(Product).options(joinedload(Product.category))
    total_stmt = select(func.count(Product.id))

    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Product.name.ilike(term),
                Product.sku.ilike(term),
                Product.description.ilike(term),
            )
        )
    if category_id is not None:
        filters.append(Product.category_id == category_id)
    if min_price is not None:
        filters.append(Product.price >= min_price)
    if max_price is not None:
        filters.append(Product.price <= max_price)
    if stock_status == "in_stock":
        filters.append(Product.stock_quantity > 0)
    elif stock_status == "low_stock":
        filters.extend([Product.stock_quantity > 0, Product.stock_quantity <= settings.LOW_STOCK_THRESHOLD])
    elif stock_status == "out_of_stock":
        filters.append(Product.stock_quantity == 0)
    if is_active is not None:
        filters.append(Product.is_active == is_active)

    if filters:
        stmt = stmt.where(*filters)
        total_stmt = total_stmt.where(*filters)

    sort_map = {
        "name": Product.name,
        "price": Product.price,
        "stock_quantity": Product.stock_quantity,
        "sku": Product.sku,
        "created_at": Product.created_at,
        "id": Product.id,
    }
    sort_col = sort_map.get(sort_by, Product.created_at)
    order_expr = sort_col.asc() if sort_order == "asc" else sort_col.desc()

    total = db.scalar(total_stmt) or 0
    offset = (page - 1) * page_size
    products = db.scalars(
        stmt.order_by(order_expr, Product.id.desc()).offset(offset).limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[ProductResponse.model_validate(p) for p in products],
        page=page,
        page_size=page_size,
        total=total,
    )


def get_product(db: Session, product_id: int) -> Product:
    product = db.scalar(
        select(Product).options(joinedload(Product.category)).where(Product.id == product_id)
    )
    if not product:
        raise AppException("Product not found", status_code=404, code="PRODUCT_NOT_FOUND")
    return product


def update_product(db: Session, product_id: int, data: ProductUpdate) -> Product:
    product = db.get(Product, product_id)
    if not product:
        raise AppException("Product not found", status_code=404, code="PRODUCT_NOT_FOUND")

    updates = data.model_dump(exclude_unset=True)
    if "sku" in updates and updates["sku"] is not None:
        new_sku = updates["sku"].strip().upper()
        conflict = db.scalar(
            select(Product).where(Product.sku == new_sku, Product.id != product_id)
        )
        if conflict:
            raise AppException("Product SKU already exists", status_code=409, code="SKU_EXISTS")
        updates["sku"] = new_sku

    if "category_id" in updates and updates["category_id"] is not None:
        category = db.get(Category, updates["category_id"])
        if not category:
            raise AppException("Category not found", status_code=404, code="CATEGORY_NOT_FOUND")

    for field in ("name", "description", "image_url"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip() or None if field != "name" else updates[field].strip()

    for key, value in updates.items():
        setattr(product, key, value)

    db.commit()
    return get_product(db, product_id)


def delete_product(db: Session, product_id: int) -> dict:
    product = db.get(Product, product_id)
    if not product:
        raise AppException("Product not found", status_code=404, code="PRODUCT_NOT_FOUND")

    order_ref_count = db.scalar(
        select(func.count(OrderItem.id)).where(OrderItem.product_id == product_id)
    ) or 0

    if order_ref_count > 0:
        product.is_active = False
        db.commit()
        return {
            "message": "Product has historical order references and was deactivated (soft deleted).",
            "soft_deleted": True,
        }

    db.delete(product)
    db.commit()
    return {
        "message": "Product deleted",
        "soft_deleted": False,
    }
