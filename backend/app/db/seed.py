"""Idempotent seeding utilities for admin accounts and sample e-commerce data."""

import argparse
from decimal import Decimal
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.database import SessionLocal
from app.models.category import Category
from app.models.customer import Customer
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User

SEED_USERS = [
    {
        "name": "System Admin",
        "email": "admin@example.com",
        "password": "admin@1234",
        "role": "admin",
        "is_active": True,
    },
    {
        "name": "Priya Sharma",
        "email": "manager@example.com",
        "password": "Password123!",
        "role": "admin",
        "is_active": True,
    },
    {
        "name": "Alex Morgan",
        "email": "alex@example.com",
        "password": "Password123!",
        "role": "user",
        "is_active": True,
    },
    {
        "name": "Sarah Jenkins",
        "email": "sarah@example.com",
        "password": "Password123!",
        "role": "user",
        "is_active": True,
    },
    {
        "name": "Rahul Verma",
        "email": "rahul@example.com",
        "password": "Password123!",
        "role": "user",
        "is_active": True,
    },
]

SEED_CATEGORIES = [
    {
        "name": "Electronics",
        "description": "Smartphones, laptops, audio gear, and personal electronics",
        "is_active": True,
    },
    {
        "name": "Home & Kitchen",
        "description": "Appliances, cookware, and smart home essentials",
        "is_active": True,
    },
    {
        "name": "Fashion & Apparel",
        "description": "Everyday clothing, footwear, and seasonal wear",
        "is_active": True,
    },
    {
        "name": "Office & Workspace",
        "description": "Ergonomic chairs, desks, keyboards, and stationery",
        "is_active": True,
    },
    {
        "name": "Sports & Fitness",
        "description": "Yoga mats, dumbbells, trackers, and outdoor gear",
        "is_active": True,
    },
]

SEED_CUSTOMERS = [
    {
        "name": "Aarav Mehta",
        "email": "aarav.mehta@customer.com",
        "phone": "+91 98201 11223",
        "address": "14 Marine Drive",
        "city": "Mumbai",
        "state": "Maharashtra",
        "postal_code": "400020",
        "owner_email": "admin@example.com",
    },
    {
        "name": "Neha Kapoor",
        "email": "neha.kapoor@customer.com",
        "phone": "+91 98112 33445",
        "address": "42 Indiranagar 100ft Rd",
        "city": "Bengaluru",
        "state": "Karnataka",
        "postal_code": "560038",
        "owner_email": "alex@example.com",
    },
    {
        "name": "Rohan Nair",
        "email": "rohan.nair@customer.com",
        "phone": "+91 98450 55667",
        "address": "7 Jubilee Hills",
        "city": "Hyderabad",
        "state": "Telangana",
        "postal_code": "500033",
        "owner_email": "sarah@example.com",
    },
    {
        "name": "Ananya Iyer",
        "email": "ananya.iyer@customer.com",
        "phone": "+91 98940 77889",
        "address": "28 Besant Nagar",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "postal_code": "600090",
        "owner_email": "rahul@example.com",
    },
    {
        "name": "Vikram Singh",
        "email": "vikram.singh@customer.com",
        "phone": "+91 99100 99001",
        "address": "19 Connaught Place",
        "city": "New Delhi",
        "state": "Delhi",
        "postal_code": "110001",
        "owner_email": "admin@example.com",
    },
]

SEED_PRODUCTS = [
    {
        "name": "Noise-Cancelling Headphones",
        "description": "Over-ear wireless ANC headphones with 40-hour battery life.",
        "sku": "ELEC-101",
        "category_name": "Electronics",
        "price": Decimal("8999.00"),
        "stock_quantity": 25,
        "image_url": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400",
        "is_active": True,
    },
    {
        "name": "Espresso Coffee Maker",
        "description": "15-bar stainless steel espresso and cappuccino machine.",
        "sku": "HOME-202",
        "category_name": "Home & Kitchen",
        "price": Decimal("12499.00"),
        "stock_quantity": 8,
        "image_url": "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=400",
        "is_active": True,
    },
    {
        "name": "Classic Cotton Hoodie",
        "description": "Heavyweight 100% combed cotton fleece pullover hoodie.",
        "sku": "FASH-303",
        "category_name": "Fashion & Apparel",
        "price": Decimal("1999.00"),
        "stock_quantity": 45,
        "image_url": "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=400",
        "is_active": True,
    },
    {
        "name": "Mechanical Wireless Keyboard",
        "description": "Compact 75% hot-swappable tactile mechanical keyboard.",
        "sku": "OFFC-404",
        "category_name": "Office & Workspace",
        "price": Decimal("5499.00"),
        "stock_quantity": 6,
        "image_url": "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400",
        "is_active": True,
    },
    {
        "name": "Adjustable Dumbbell Set",
        "description": "Space-saving cast iron adjustable dumbbells up to 24 kg.",
        "sku": "SPRT-505",
        "category_name": "Sports & Fitness",
        "price": Decimal("6499.00"),
        "stock_quantity": 15,
        "image_url": "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=400",
        "is_active": True,
    },
    # 15 additional products (3 per category)
    {
        "name": "4K Ultra HD Monitor 27\"",
        "description": "IPS 27-inch UHD display with USB-C 65W power delivery.",
        "sku": "ELEC-102",
        "category_name": "Electronics",
        "price": Decimal("27999.00"),
        "stock_quantity": 12,
        "image_url": "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400",
        "is_active": True,
    },
    {
        "name": "Portable Bluetooth Speaker",
        "description": "IP67 waterproof wireless speaker with deep bass and 18h playtime.",
        "sku": "ELEC-103",
        "category_name": "Electronics",
        "price": Decimal("3999.00"),
        "stock_quantity": 34,
        "image_url": "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400",
        "is_active": True,
    },
    {
        "name": "Smart Fitness Watch",
        "description": "AMOLED smartwatch with GPS, heart rate, and sleep tracking.",
        "sku": "ELEC-104",
        "category_name": "Electronics",
        "price": Decimal("10999.00"),
        "stock_quantity": 7,
        "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400",
        "is_active": True,
    },
    {
        "name": "Digital Air Fryer 5L",
        "description": "Rapid air circulation fryer with 8 preset cooking modes.",
        "sku": "HOME-203",
        "category_name": "Home & Kitchen",
        "price": Decimal("6799.00"),
        "stock_quantity": 19,
        "image_url": "https://images.unsplash.com/photo-1585515320310-259814833e62?w=400",
        "is_active": True,
    },
    {
        "name": "Cast Iron Skillet 12\"",
        "description": "Pre-seasoned heavy-duty cast iron frying pan for stovetop and oven.",
        "sku": "HOME-204",
        "category_name": "Home & Kitchen",
        "price": Decimal("2499.00"),
        "stock_quantity": 28,
        "image_url": "https://images.unsplash.com/photo-1584990347449-a8f7b0b1a4f7?w=400",
        "is_active": True,
    },
    {
        "name": "HEPA Air Purifier",
        "description": "True H13 HEPA air purifier for bedrooms and living rooms up to 450 sq ft.",
        "sku": "HOME-205",
        "category_name": "Home & Kitchen",
        "price": Decimal("9499.00"),
        "stock_quantity": 0,
        "image_url": "https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400",
        "is_active": True,
    },
    {
        "name": "Slim Fit Denim Jacket",
        "description": "Classic washed indigo stretch denim jacket with brass buttons.",
        "sku": "FASH-304",
        "category_name": "Fashion & Apparel",
        "price": Decimal("3299.00"),
        "stock_quantity": 22,
        "image_url": "https://images.unsplash.com/photo-1551537482-f2075a1d41f2?w=400",
        "is_active": True,
    },
    {
        "name": "Everyday Running Sneakers",
        "description": "Breathable knit mesh sneakers with cushioned EVA midsole.",
        "sku": "FASH-305",
        "category_name": "Fashion & Apparel",
        "price": Decimal("4499.00"),
        "stock_quantity": 30,
        "image_url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400",
        "is_active": True,
    },
    {
        "name": "Polarized Aviator Sunglasses",
        "description": "UV400 polarized metal-frame sunglasses with hard travel case.",
        "sku": "FASH-306",
        "category_name": "Fashion & Apparel",
        "price": Decimal("1799.00"),
        "stock_quantity": 40,
        "image_url": "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400",
        "is_active": True,
    },
    {
        "name": "Ergonomic Mesh Office Chair",
        "description": "Adjustable lumbar support, 3D armrests, and breathable mesh back.",
        "sku": "OFFC-405",
        "category_name": "Office & Workspace",
        "price": Decimal("15999.00"),
        "stock_quantity": 9,
        "image_url": "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=400",
        "is_active": True,
    },
    {
        "name": "Aluminum Laptop Stand",
        "description": "Foldable anodized aluminum riser compatible with 11–17 inch laptops.",
        "sku": "OFFC-406",
        "category_name": "Office & Workspace",
        "price": Decimal("1499.00"),
        "stock_quantity": 52,
        "image_url": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400",
        "is_active": True,
    },
    {
        "name": "USB-C 8-in-1 Docking Hub",
        "description": "4K HDMI, Gigabit Ethernet, SD/TF reader, and 100W PD passthrough.",
        "sku": "OFFC-407",
        "category_name": "Office & Workspace",
        "price": Decimal("2999.00"),
        "stock_quantity": 4,
        "image_url": "https://images.unsplash.com/photo-1625842268584-8f3296236761?w=400",
        "is_active": True,
    },
    {
        "name": "Non-Slip TPE Yoga Mat",
        "description": "6mm eco-friendly dual-layer cushioned exercise mat with carry strap.",
        "sku": "SPRT-506",
        "category_name": "Sports & Fitness",
        "price": Decimal("1299.00"),
        "stock_quantity": 38,
        "image_url": "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=400",
        "is_active": True,
    },
    {
        "name": "Insulated Stainless Bottle 1L",
        "description": "Double-wall vacuum flask keeping drinks cold 24h or hot 12h.",
        "sku": "SPRT-507",
        "category_name": "Sports & Fitness",
        "price": Decimal("999.00"),
        "stock_quantity": 60,
        "image_url": "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400",
        "is_active": True,
    },
    {
        "name": "Resistance Bands Pro Kit",
        "description": "5-level fabric and latex resistance loop set with door anchor.",
        "sku": "SPRT-508",
        "category_name": "Sports & Fitness",
        "price": Decimal("1599.00"),
        "stock_quantity": 21,
        "image_url": "https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=400",
        "is_active": True,
    },
]

SEED_ORDERS = [
    {
        "order_number": "ORD-20261208-SEED01",
        "customer_email": "aarav.mehta@customer.com",
        "owner_email": "admin@example.com",
        "status": "delivered",
        "payment_status": "paid",
        "discount": Decimal("500.00"),
        "notes": "Delivered with priority shipping",
        "items": [
            {"sku": "ELEC-101", "quantity": 1},
            {"sku": "OFFC-404", "quantity": 1},
        ],
    },
    {
        "order_number": "ORD-20261208-SEED02",
        "customer_email": "neha.kapoor@customer.com",
        "owner_email": "alex@example.com",
        "status": "shipped",
        "payment_status": "paid",
        "discount": Decimal("0.00"),
        "notes": "Handle fragile appliance with care",
        "items": [
            {"sku": "HOME-202", "quantity": 1},
        ],
    },
    {
        "order_number": "ORD-20261208-SEED03",
        "customer_email": "rohan.nair@customer.com",
        "owner_email": "sarah@example.com",
        "status": "processing",
        "payment_status": "paid",
        "discount": Decimal("200.00"),
        "notes": "Gift wrap requested",
        "items": [
            {"sku": "FASH-303", "quantity": 2},
        ],
    },
    {
        "order_number": "ORD-20261208-SEED04",
        "customer_email": "ananya.iyer@customer.com",
        "owner_email": "rahul@example.com",
        "status": "pending",
        "payment_status": "unpaid",
        "discount": Decimal("0.00"),
        "notes": "Cash on delivery requested",
        "items": [
            {"sku": "SPRT-505", "quantity": 1},
        ],
    },
    {
        "order_number": "ORD-20261208-SEED05",
        "customer_email": "vikram.singh@customer.com",
        "owner_email": "admin@example.com",
        "status": "confirmed",
        "payment_status": "unpaid",
        "discount": Decimal("0.00"),
        "notes": "Corporate desk & audio bundle",
        "items": [
            {"sku": "ELEC-101", "quantity": 1},
            {"sku": "FASH-303", "quantity": 1},
        ],
    },
]


def ensure_admin(email: str, password: str | None = None, name: str = "System Admin") -> None:
    db = SessionLocal()
    try:
        normalized_email = email.strip().lower()
        user = db.scalar(select(User).where(User.email == normalized_email))
        if user:
            user.role = "admin"
            user.is_active = True
            if name and user.name == "User":
                user.name = name
            if password:
                user.hashed_password = hash_password(password)
            db.commit()
            print(f"Updated existing user '{normalized_email}' to role='admin'.")
            return

        if not password:
            print("Password is required when creating a new admin user.", file=sys.stderr)
            sys.exit(1)

        admin = User(
            name=name.strip(),
            email=normalized_email,
            hashed_password=hash_password(password),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Created new admin user '{normalized_email}'.")
    finally:
        db.close()


def seed_sample_data(db: Session, commit: bool = True) -> dict[str, int]:
    """Idempotently seed 5 users, 5 categories, 5 customers, 5 products, and 5 orders."""
    created_counts = {
        "users": 0,
        "categories": 0,
        "customers": 0,
        "products": 0,
        "orders": 0,
    }

    # 1. Users
    users_by_email: dict[str, User] = {}
    for entry in SEED_USERS:
        email = entry["email"].lower()
        user = db.scalar(select(User).where(User.email == email))
        if not user:
            user = User(
                name=entry["name"],
                email=email,
                hashed_password=hash_password(entry["password"]),
                role=entry["role"],
                is_active=entry["is_active"],
            )
            db.add(user)
            db.flush()
            created_counts["users"] += 1
        elif email == "admin@example.com":
            # Ensure existing admin@example.com can access admin panel without altering password
            user.role = "admin"
            user.is_active = True
            if user.name == "User":
                user.name = entry["name"]
            db.flush()
        users_by_email[email] = user

    # 2. Categories
    categories_by_name: dict[str, Category] = {}
    for entry in SEED_CATEGORIES:
        category = db.scalar(select(Category).where(Category.name == entry["name"]))
        if not category:
            category = Category(
                name=entry["name"],
                description=entry["description"],
                is_active=entry["is_active"],
            )
            db.add(category)
            db.flush()
            created_counts["categories"] += 1
        categories_by_name[entry["name"]] = category

    # 3. Customers
    customers_by_email: dict[str, Customer] = {}
    for entry in SEED_CUSTOMERS:
        email = entry["email"].lower()
        customer = db.scalar(select(Customer).where(Customer.email == email))
        if not customer:
            owner = users_by_email.get(entry["owner_email"])
            customer = Customer(
                user_id=owner.id if owner else None,
                name=entry["name"],
                email=email,
                phone=entry["phone"],
                address=entry["address"],
                city=entry["city"],
                state=entry["state"],
                postal_code=entry["postal_code"],
            )
            db.add(customer)
            db.flush()
            created_counts["customers"] += 1
        customers_by_email[email] = customer

    # 4. Products
    products_by_sku: dict[str, Product] = {}
    for entry in SEED_PRODUCTS:
        product = db.scalar(select(Product).where(Product.sku == entry["sku"]))
        if not product:
            category = categories_by_name.get(entry["category_name"])
            product = Product(
                name=entry["name"],
                description=entry["description"],
                sku=entry["sku"],
                category_id=category.id if category else None,
                price=entry["price"],
                stock_quantity=entry["stock_quantity"],
                image_url=entry["image_url"],
                is_active=entry["is_active"],
            )
            db.add(product)
            db.flush()
            created_counts["products"] += 1
        products_by_sku[entry["sku"]] = product

    # 5. Orders + OrderItems
    for entry in SEED_ORDERS:
        existing_order = db.scalar(
            select(Order).where(Order.order_number == entry["order_number"])
        )
        if existing_order:
            continue

        customer = customers_by_email[entry["customer_email"].lower()]
        owner = users_by_email.get(entry["owner_email"].lower())
        subtotal = Decimal("0.00")
        order_items: list[OrderItem] = []

        for item in entry["items"]:
            product = products_by_sku[item["sku"]]
            unit_price = Decimal(str(product.price))
            line_total = (unit_price * item["quantity"]).quantize(Decimal("0.01"))
            subtotal += line_total
            order_items.append(
                OrderItem(
                    product_id=product.id,
                    quantity=item["quantity"],
                    unit_price=unit_price,
                    line_total=line_total,
                )
            )

        discount = entry["discount"]
        total_amount = max(Decimal("0.00"), subtotal - discount)
        order = Order(
            customer_id=customer.id,
            user_id=owner.id if owner else None,
            order_number=entry["order_number"],
            subtotal=subtotal,
            tax=Decimal("0.00"),
            discount=discount,
            total_amount=total_amount,
            status=entry["status"],
            payment_status=entry["payment_status"],
            notes=entry["notes"],
            stock_restored=False,
            items=order_items,
        )
        db.add(order)
        created_counts["orders"] += 1

    if commit:
        db.commit()
    else:
        db.flush()
    return created_counts


def remove_seeded_data(db: Session, commit: bool = True) -> None:
    """Remove only the deterministic seed records (used by Alembic downgrade)."""
    order_numbers = [o["order_number"] for o in SEED_ORDERS]
    for ord_row in db.scalars(select(Order).where(Order.order_number.in_(order_numbers))).all():
        db.delete(ord_row)
    db.flush()

    skus = [p["sku"] for p in SEED_PRODUCTS]
    for prod in db.scalars(select(Product).where(Product.sku.in_(skus))).all():
        db.delete(prod)
    db.flush()

    cust_emails = [c["email"].lower() for c in SEED_CUSTOMERS]
    for cust in db.scalars(select(Customer).where(Customer.email.in_(cust_emails))).all():
        db.delete(cust)
    db.flush()

    cat_names = [c["name"] for c in SEED_CATEGORIES]
    for cat in db.scalars(select(Category).where(Category.name.in_(cat_names))).all():
        db.delete(cat)
    db.flush()

    # Keep admin@example.com so pre-existing login is never deleted
    seed_user_emails = [u["email"].lower() for u in SEED_USERS if u["email"] != "admin@example.com"]
    for usr in db.scalars(select(User).where(User.email.in_(seed_user_emails))).all():
        db.delete(usr)

    if commit:
        db.commit()
    else:
        db.flush()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed sample data or manage admin user.")
    parser.add_argument("--email", required=False, help="Admin email address to create/promote")
    parser.add_argument("--password", required=False, help="Password (required for new user)")
    parser.add_argument("--name", default="System Admin", help="Display name")
    parser.add_argument(
        "--all",
        action="store_true",
        help="Seed 5 sample records in users, categories, customers, products, and orders",
    )
    args = parser.parse_args()

    if args.email:
        ensure_admin(email=args.email, password=args.password, name=args.name)
    else:
        session = SessionLocal()
        try:
            counts = seed_sample_data(session)
            print("Seed completed (newly created rows):", counts)
        finally:
            session.close()
