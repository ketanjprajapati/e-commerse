# E-Commerce Management System

A full-stack E-Commerce Management System built with **FastAPI**, **SQLAlchemy 2.0**, **MySQL**, **Alembic**, **React**, **TypeScript**, **Tailwind CSS**, **TanStack Query**, **React Hook Form + Zod**, and **Recharts**.

---

## Architecture Overview

```text
backend/
  alembic/                  # Non-destructive database migrations
  app/
    core/                   # Settings, Argon2/JWT security, logging, rate limiting, exception handlers
    db/                     # SQLAlchemy 2.0 Base, session management, admin seed CLI
    dependencies/           # get_current_user & require_role RBAC dependencies
    models/                 # User, Customer, Category, Product, Order, OrderItem
    routes/                 # FastAPI controllers (thin HTTP layer)
    schema/                 # Pydantic v2 request/response schemas
    services/               # Business logic, transactions, row-locking, aggregations
  tests/                    # Pytest unit & integration tests
frontend/
  src/
    api/                    # Typed Axios client and endpoint modules
    components/common/      # Reusable UI kit (DataTable, Modal, ConfirmDialog, Pagination, etc.)
    components/layout/      # Responsive Sidebar, Header, DashboardLayout
    context/                # AuthContext (/auth/me hydration) & ToastContext
    pages/                  # Dashboard, Customers, Categories, Products, Orders, Users, Reports, Settings
    types/                  # TypeScript API interfaces
```

---

## Prerequisites

- **Python** 3.12+ (tested with Python 3.14)
- **MySQL** 8.0+
- **Node.js** 20+ and `npm`

---

## Backend Setup

1. Create and activate a virtual environment:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. Configure environment variables (`backend/.env` based on `backend/.env.example`):
   ```env
   APP_NAME="Ecommerce Management API"
   ENVIRONMENT=development
   DEBUG=false
   LOG_LEVEL=INFO
   DATABASE_URL=mysql+pymysql://<user>:<password>@localhost:3306/ecommerce_db
   SECRET_KEY=<generate-a-long-random-secret>
   ALGORITHM=HS256
   ACCESS_TOKEN_EXPIRE_MINUTES=30
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   DEFAULT_TAX_RATE=0.0
   LOW_STOCK_THRESHOLD=10
   ```

3. Run Alembic database migrations (also seeds 5 initial records per core table idempotently):
   ```powershell
   .\.venv\Scripts\alembic.exe upgrade head
   ```

4. Seed sample data or create/promote an Admin user manually (idempotent CLI):
   ```powershell
   # Seed 5 sample records in users, categories, customers, products, and orders:
   .\.venv\Scripts\python.exe -m app.db.seed --all

   # Promote an existing registered user to admin:
   .\.venv\Scripts\python.exe -m app.db.seed --email admin@example.com

   # Or create a brand-new admin account:
   .\.venv\Scripts\python.exe -m app.db.seed --email admin@example.com --password "StrongPassword123!" --name "System Admin"
   ```
   - Seeded admin account: `admin@example.com` (existing password preserved; `admin@1234` on fresh DB) and `manager@example.com` / `Password123!`.
   - Seeded standard user accounts: `alex@example.com`, `sarah@example.com`, `rahul@example.com` / `Password123!`.

5. Start the FastAPI server:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
   ```
   - Interactive OpenAPI Swagger Docs: `http://127.0.0.1:8000/docs`
   - Health Check: `http://127.0.0.1:8000/health`

---

## Frontend Setup

1. Install dependencies:
   ```powershell
   cd frontend
   npm install
   ```

2. Configure `frontend/.env` (see `frontend/.env.example`):
   ```env
   VITE_API_URL=http://127.0.0.1:8000/api
   ```

3. Start the Vite development server:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5173`.

4. Production build & lint:
   ```powershell
   npm run build
   npm run lint
   ```

---

## Running Tests

### Backend Tests (`pytest`)
Tests run in isolation using an in-memory SQLite database with foreign keys enabled so your MySQL database is never modified during test runs.
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## Key Business Rules & API Summary

- **Authentication & RBAC (`/api/auth/*`, `/api/users/*`)**:
  - Passwords hashed with **Argon2id** (`pwdlib`).
  - Public registration (`POST /api/auth/register`) always assigns `role="user"`.
  - Auth endpoints are rate-limited (`429 Too Many Requests`).
  - Admin-only routes: Product writes, Category writes, User management (`/api/users`), Order status updates (`PATCH /api/orders/{id}/status`), and Dashboard/Reports (`/api/dashboard/*`).
  - Standard `user` accounts are scoped to their own `customers` and `orders` (`user_id` ownership check prevents IDOR).
- **Orders & Inventory (`/api/orders/*`)**:
  - Product rows are locked deterministically via `SELECT ... FOR UPDATE` inside a single DB transaction to prevent overselling and deadlocks.
  - Subtotals, tax, discounts, and `total_amount` are calculated strictly on the backend.
  - `order_items.unit_price` and `line_total` preserve historical pricing even if product prices change later.
  - Cancellations (`POST /api/orders/{id}/cancel`) are permitted only in `pending`, `confirmed`, or `processing` status and use a `stock_restored` flag under row locking to prevent duplicate stock restoration.
- **Revenue Calculation Rule (`/api/dashboard/summary`, `/sales-chart`)**:
  - Revenue is defined as `SUM(orders.total_amount)` for non-cancelled orders (`status != 'cancelled'`) where `payment_status == 'paid'` **or** `status == 'delivered'`.

---

## Production Security Considerations (Cookies, CSRF & HTTPS)

- **HTTPS**: Always terminate TLS (HTTPS) in front of both the API and frontend in production so credentials and JWTs cannot be sniffed in transit.
- **Token Storage vs. HttpOnly Cookies**: This application uses JWT Bearer tokens stored in `localStorage` for straightforward SPA/API development. For hardened production deployments, issue short-lived `HttpOnly; Secure; SameSite=Lax` cookies from `/api/auth/login` (and clear them on `/api/auth/logout`) so JavaScript cannot read the session token via XSS.
- **CSRF Protection**: When switching from `Authorization: Bearer` headers to cookies, enforce CSRF protection (e.g., double-submit CSRF token header `X-CSRF-Token` validated server-side on state-changing requests) alongside strict `CORS_ORIGINS` allowlisting.
- **Secrets**: Never commit `.env` files; inject `SECRET_KEY` and `DATABASE_URL` via your deployment platform's secret manager.

