# RigYard Server

REST API for RigYard, an equipment rental platform where owners list equipment, customers book and pay online, and admins manage the marketplace.

**Live API:** https://YOUR-SERVER.vercel.app
**Live site:** https://YOUR-CLIENT.vercel.app

## Key features
- JWT verification with role-based middleware (`verifyToken`, `verifyRenter`, `verifyOwner`, `verifyAdmin`)
- Equipment CRUD with admin approval
- Server-side search, filters and sorting
- Stripe Checkout; a booking is saved only after payment succeeds
- Favorites, rentals, user management
- Admin and owner analytics

## npm packages
express, cors, mongodb, jose, stripe, nodemon (dev)

## Environment variables
| Name | Purpose |
|---|---|
| PORT | Local port |
| MONGODB_URI | MongoDB connection string |
| DB_NAME | Database name |
| CLIENT_URL | Client URL(s), comma-separated |
| STRIPE_SECRET_KEY | Stripe secret key |

## Run locally
```
npm install
npm run dev
