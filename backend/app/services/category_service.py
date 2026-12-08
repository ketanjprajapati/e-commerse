from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.category import Category
from app.models.product import Product
from app.schema.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.schema.common import PaginatedResponse


def _category_to_response(category: Category, product_count: int) -> CategoryResponse:
    return CategoryResponse(
        id=category.id,
        name=category.name,
        description=category.description,
        is_active=category.is_active,
        product_count=product_count,
        created_at=category.created_at,
    )


def create_category(db: Session, data: CategoryCreate) -> CategoryResponse:
    name = data.name.strip()
    existing = db.scalar(select(Category).where(func.lower(Category.name) == name.lower()))
    if existing:
        raise AppException("Category name already exists", status_code=409, code="CATEGORY_EXISTS")

    category = Category(
        name=name,
        description=data.description.strip() if data.description else None,
        is_active=data.is_active,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return _category_to_response(category, 0)


def list_categories(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    is_active: bool | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> PaginatedResponse[CategoryResponse]:
    count_subq = (
        select(
            Product.category_id.label("category_id"),
            func.count(Product.id).label("product_count"),
        )
        .group_by(Product.category_id)
        .subquery()
    )

    product_count_col = func.coalesce(count_subq.c.product_count, 0).label("product_count")
    stmt = select(Category, product_count_col).outerjoin(
        count_subq, Category.id == count_subq.c.category_id
    )
    total_stmt = select(func.count(Category.id))

    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(Category.name.ilike(term), Category.description.ilike(term)))
    if is_active is not None:
        filters.append(Category.is_active == is_active)

    if filters:
        stmt = stmt.where(*filters)
        total_stmt = total_stmt.where(*filters)

    sort_map = {
        "name": Category.name,
        "created_at": Category.created_at,
        "id": Category.id,
    }
    sort_col = sort_map.get(sort_by, Category.created_at)
    order_expr = sort_col.asc() if sort_order == "asc" else sort_col.desc()

    total = db.scalar(total_stmt) or 0
    offset = (page - 1) * page_size
    rows = db.execute(stmt.order_by(order_expr, Category.id.desc()).offset(offset).limit(page_size)).all()

    items = [_category_to_response(cat, int(prod_count)) for cat, prod_count in rows]
    return PaginatedResponse.create(items=items, page=page, page_size=page_size, total=total)


def get_category(db: Session, category_id: int) -> CategoryResponse:
    category = db.get(Category, category_id)
    if not category:
        raise AppException("Category not found", status_code=404, code="CATEGORY_NOT_FOUND")
    product_count = db.scalar(
        select(func.count(Product.id)).where(Product.category_id == category_id)
    ) or 0
    return _category_to_response(category, int(product_count))


def update_category(db: Session, category_id: int, data: CategoryUpdate) -> CategoryResponse:
    category = db.get(Category, category_id)
    if not category:
        raise AppException("Category not found", status_code=404, code="CATEGORY_NOT_FOUND")

    updates = data.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] is not None:
        new_name = updates["name"].strip()
        conflict = db.scalar(
            select(Category).where(
                func.lower(Category.name) == new_name.lower(),
                Category.id != category_id,
            )
        )
        if conflict:
            raise AppException("Category name already exists", status_code=409, code="CATEGORY_EXISTS")
        updates["name"] = new_name

    if "description" in updates and updates["description"] is not None:
        updates["description"] = updates["description"].strip()

    for key, value in updates.items():
        setattr(category, key, value)

    db.commit()
    db.refresh(category)
    product_count = db.scalar(
        select(func.count(Product.id)).where(Product.category_id == category_id)
    ) or 0
    return _category_to_response(category, int(product_count))


def delete_category(
    db: Session,
    category_id: int,
    reassign_to_category_id: int | None = None,
) -> None:
    category = db.get(Category, category_id)
    if not category:
        raise AppException("Category not found", status_code=404, code="CATEGORY_NOT_FOUND")

    product_count = db.scalar(
        select(func.count(Product.id)).where(Product.category_id == category_id)
    ) or 0

    if product_count > 0:
        if reassign_to_category_id is None:
            raise AppException(
                "Cannot delete category with existing products. Reassign products first or provide reassign_to_category_id.",
                status_code=409,
                code="CATEGORY_HAS_PRODUCTS",
            )
        if reassign_to_category_id == category_id:
            raise AppException(
                "Target reassignment category must be different",
                status_code=400,
                code="INVALID_REASSIGNMENT",
            )
        target = db.get(Category, reassign_to_category_id)
        if not target:
            raise AppException(
                "Target reassignment category not found",
                status_code=404,
                code="CATEGORY_NOT_FOUND",
            )
        db.execute(
            update(Product)
            .where(Product.category_id == category_id)
            .values(category_id=reassign_to_category_id)
        )

    db.delete(category)
    db.commit()

