import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";

const router = Router();
router.use(verifyToken, verifyAdmin);

const ROLES = ["customer", "owner", "admin"];
const USER_STATUSES = ["active", "blocked"];
const BOOKING_STATUSES = ["pending", "confirmed", "completed", "cancelled"];
const isId = (id) => /^[a-f\d]{24}$/i.test(id);

router.get("/users", async (req, res) => {
  const db = await getDb();
  const users = await db
    .collection("user")
    .find({}, { projection: { name: 1, email: 1, role: 1, status: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .toArray();
  res.json(users);
});

router.patch("/users/:id", async (req, res) => {
  const { id } = req.params;
  const { role, status } = req.body ?? {};
  const update = {};
  if (ROLES.includes(role)) update.role = role;
  if (USER_STATUSES.includes(status)) update.status = status;

  if (!isId(id) || !Object.keys(update).length) return res.status(400).json({ message: "Invalid request" });
  // Stops an admin from locking themselves out
  if (id === req.user.id) return res.status(400).json({ message: "You cannot change your own account" });

  const db = await getDb();
  const result = await db.collection("user").updateOne({ _id: new ObjectId(id) }, { $set: update });
  if (!result.matchedCount) return res.status(404).json({ message: "User not found" });
  res.json(update);
});

router.get("/bookings", async (req, res) => {
  const db = await getDb();
  res.json(await db.collection("bookings").find().sort({ createdAt: -1 }).toArray());
});

router.patch("/bookings/:id", async (req, res) => {
  const { id } = req.params;
  const bookingStatus = req.body?.bookingStatus;
  if (!isId(id) || !BOOKING_STATUSES.includes(bookingStatus)) {
    return res.status(400).json({ message: "Invalid request" });
  }
  const db = await getDb();
  const result = await db.collection("bookings").updateOne({ _id: new ObjectId(id) }, { $set: { bookingStatus } });
  if (!result.matchedCount) return res.status(404).json({ message: "Booking not found" });
  res.json({ bookingStatus });
});

export default router;