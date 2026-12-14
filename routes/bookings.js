import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter } from "../middleware/auth.js";
import { validateBooking, calculateTotal } from "../models/booking.js";

const router = Router();

// Checks the request and returns the price. Payment will reuse this
router.post("/quote", verifyToken, verifyRenter, async (req, res) => {
  const { data, error } = validateBooking(req.body);
  if (error) return res.status(400).json({ message: error });

  const id = req.body.equipmentId;
  if (!/^[a-f\d]{24}$/i.test(id)) return res.status(404).json({ message: "Equipment not found" });

  const db = await getDb();
  const item = await db.collection("equipment").findOne({ _id: new ObjectId(id), status: "approved" });
  if (!item) return res.status(404).json({ message: "Equipment not found" });

  // Units already booked for any of the requested dates
  const overlapping = await db
    .collection("bookings")
    .find({
      equipmentId: item._id,
      bookingStatus: { $ne: "cancelled" },
      startDate: { $lte: data.endDate },
      endDate: { $gte: data.startDate },
    })
    .toArray();
  const booked = overlapping.reduce((sum, booking) => sum + booking.quantity, 0);
  const available = Math.max(item.quantity - booked, 0);

  if (data.quantity > available) {
    return res.status(409).json({ message: `Only ${available} available for these dates` });
  }

  res.json({ ...calculateTotal(item, data), available });
});

export default router;