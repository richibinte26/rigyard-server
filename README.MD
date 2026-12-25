<div align="center">

# 🚜 RigYard Server

### REST API for the RigYard equipment rental platform

[**Live API**]https://rigyard-server.vercel.app/ · [**Live Site**]https://rigyard-client.vercel.app/ · [**Client Repository**]https://github.com/richibinte26/rigyard-client

</div>

---

## 📌 Purpose

This is the backend of RigYard, an equipment rental marketplace. It stores equipment, favorites, bookings and payments, checks every user's login and role, calculates rental prices, takes payments through Stripe and produces the analytics for owners and admins.

## ✨ Key Features

- JWT verification with the identity provider's public keys, and role-based middleware: `verifyToken`, `verifyRenter`, `verifyOwner`, `verifyAdmin`
- The user's role and blocked status are read from the database on every request, so changes apply at once
- Equipment CRUD with an admin approval flow (pending, approved, rejected)
- Server-side search, filters (category, rental type, price range, availability) and sorting
- Booking quote with date validation, availability check and automatic price calculation
- Stripe Checkout: the booking and payment records are saved only after the payment succeeds, and the same payment cannot be saved twice
- Favorites, customer rentals, owner rentals and admin user and rental management
- Analytics for customers, owners and admins with monthly totals

## 🧰 Tech Stack

Express.js (ES modules) · MongoDB native driver · Stripe · jose (JWT verification) · Vercel

## 📦 npm Packages (server)

`express` · `cors` · `mongodb` · `jose` · `stripe` · `@vercel/functions` · `nodemon` (development)

## 🔑 Environment Variables

Create a `.env` file in the project root. Never commit it.

```env
PORT=5000
MONGODB_URI=
DB_NAME=
CLIENT_URL=http://localhost:3000
STRIPE_SECRET_KEY=
```

`CLIENT_URL` can hold several addresses separated by commas. The first one is the main client address, used to verify login tokens and to build the Stripe return links.

## 🚀 Run Locally

```bash
git clone https://github.com/richibinte26/rigyard-server.git
cd rigyard-server
npm install
npm run dev
```

The API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

## 🛣️ API Overview

| Area | Routes | Access |
|---|---|---|
| Health | `GET /api/health` | Public |
| Equipment | `GET /api/equipment` (search, filters, sort, limit) | Public |
| | `GET /api/equipment/:id` | Logged in |
| | `GET /mine`, `POST /`, `PATCH /:id`, `DELETE /:id` | Owner (admin for edit and delete) |
| | `GET /manage`, `PATCH /:id/status` | Admin |
| Favorites | `GET /`, `GET /POST /DELETE /:equipmentId` | Customer |
| Bookings | `POST /quote`, `POST /checkout`, `POST /confirm`, `GET /mine` | Customer |
| | `GET /owner` | Owner |
| Admin | `GET /users`, `PATCH /users/:id`, `GET /bookings`, `PATCH /bookings/:id` | Admin |
| Analytics | `GET /customer`, `GET /owner`, `GET /admin` | Matching role |

Equipment, favorites, bookings, admin and analytics routes all start with `/api/` followed by their area name.

## 🗄️ Database Collections

`user`, `session`, `account`, `jwks`, `verification` (managed by Better Auth on the client) · `equipment` · `favorites` · `bookings` · `payments`

## 🗂️ Project Structure

```text
index.js              # App setup and routes
config/               # Environment and database connection
middleware/           # Auth, role checks, error handling
models/               # Equipment and booking validation, price calculation
routes/               # users, equipment, favorites, bookings, admin, analytics
```

---

<div align="center">
Built for the equipment rental assignment · Express, MongoDB, Stripe
</div>