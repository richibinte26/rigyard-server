import { Router } from "express";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter, verifyOwner, verifyAdmin } from "../middleware/auth.js";

const router = Router();

// Totals per month for the latest 12 months that have data
async function byMonth(collection, match, value) {
  const rows = await collection
    .aggregate([
      { $match: match },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, value: { $sum: value } } },
      { $sort: { _id: -1 } },
      { $limit: 12 },
    ])
    .toArray();
  return rows.reverse().map((row) => ({ month: row._id, value: row.value }));
}

const sum = (rows) => rows[0]?.total ?? 0;
const totalAmount = (match) => [{ $match: match }, { $group: { _id: null, total: { $sum: "$amount" } } }];

router.get("/admin", verifyToken, verifyAdmin, async (req, res) => {
  const db = await getDb();
  const equipment = db.collection("equipment");
  const bookings = db.collection("bookings");
  const payments = db.collection("payments");

  const [users, items, totalBookings, pending, completed, revenue, monthly] = await Promise.all([
    db.collection("user").countDocuments(),
    equipment.countDocuments(),
    bookings.countDocuments(),
    equipment.countDocuments({ status: "pending" }),
    bookings.countDocuments({ bookingStatus: "completed" }),
    payments.aggregate(totalAmount({})).toArray(),
    byMonth(bookings, {}, 1),
  ]);

  res.json({
    stats: [
      ["Total users", users],
      ["Total equipment", items],
      ["Total bookings", totalBookings],
      ["Pending approvals", pending],
      ["Completed rentals", completed],
      ["Total revenue", `$${sum(revenue)}`],
    ],
    chartTitle: "Bookings per month",
    monthly,
  });
});

router.get("/owner", verifyToken, verifyOwner, async (req, res) => {
  const db = await getDb();
  const ownerId = req.user.id;
  const payments = db.collection("payments");

  const [items, completed, earnings, monthly] = await Promise.all([
    db.collection("equipment").countDocuments({ ownerId }),
    db.collection("bookings").countDocuments({ ownerId, bookingStatus: "completed" }),
    payments.aggregate(totalAmount({ ownerId })).toArray(),
    byMonth(payments, { ownerId }, "$amount"),
  ]);

  res.json({
    stats: [
      ["Listed equipment", items],
      ["Completed rentals", completed],
      ["Total earnings", `$${sum(earnings)}`],
    ],
    chartTitle: "Earnings per month (USD)",
    monthly,
  });
});

router.get("/customer", verifyToken, verifyRenter, async (req, res) => {
  const db = await getDb();
  const userId = req.user.id;

  const [rentals, active, favorites, spent, monthly] = await Promise.all([
    db.collection("bookings").countDocuments({ userId }),
    db.collection("bookings").countDocuments({ userId, bookingStatus: "confirmed" }),
    db.collection("favorites").countDocuments({ userId }),
    db.collection("payments").aggregate(totalAmount({ userId })).toArray(),
    byMonth(db.collection("payments"), { userId }, "$amount"),
  ]);

  res.json({
    stats: [
      ["Total rentals", rentals],
      ["Active rentals", active],
      ["Favorites", favorites],
      ["Total spent", `$${sum(spent)}`],
    ],
    chartTitle: "Spending per month (USD)",
    monthly,
  });
});

export default router;