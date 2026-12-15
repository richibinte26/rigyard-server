import { Router } from "express";
import { ObjectId } from "mongodb";
import Stripe from "stripe";
import { env } from "../config/env.js";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter } from "../middleware/auth.js";
import { validateBooking, calculateTotal } from "../models/booking.js";
import { verifyToken, verifyRenter, verifyOwner } from "../middleware/auth.js";

const router = Router();
router.get("/owner", verifyToken, verifyOwner, async (req, res) => {
  const db = await getDb();
  const bookings = await db.collection("bookings").find({ ownerId: req.user.id }).sort({ createdAt: -1 }).toArray();
  res.json(bookings);
});
router.use(verifyToken, verifyRenter);

const getStripe = () => new Stripe(process.env.STRIPE_SECRET_KEY);

// Validates the request, checks availability and calculates the price
async function checkBooking(body = {}) {
  const { data, error } = validateBooking(body);
  if (error) return { status: 400, message: error };

  const notFound = { status: 404, message: "Equipment not found" };
  if (!/^[a-f\d]{24}$/i.test(body.equipmentId)) return notFound;

  const db = await getDb();
  const item = await db.collection("equipment").findOne({ _id: new ObjectId(body.equipmentId), status: "approved" });
  if (!item) return notFound;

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
    return { status: 409, message: `Only ${available} available for these dates` };
  }

  return { item, data, quote: { ...calculateTotal(item, data), available } };
}

router.post("/quote", async (req, res) => {
  const result = await checkBooking(req.body);
  if (result.message) return res.status(result.status).json({ message: result.message });
  res.json(result.quote);
});

router.post("/checkout", async (req, res) => {
  const result = await checkBooking(req.body);
  if (result.message) return res.status(result.status).json({ message: result.message });
  const { item, data, quote } = result;
  const clientUrl = env.clientUrls[0];

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(quote.total * 100),
          product_data: { name: `${item.name} (${data.quantity} x ${quote.days} days)` },
        },
      },
    ],
    metadata: {
      userId: req.user.id,
      equipmentId: item._id.toString(),
      startDate: data.startDate.toISOString(),
      endDate: data.endDate.toISOString(),
      quantity: String(data.quantity),
      contactNumber: data.contactNumber,
      address: data.address,
      notes: data.notes,
    },
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/equipment/${item._id}`,
  });

  res.json({ url: session.url });
});

// Called by the success page. Safe to call more than once
router.post("/confirm", async (req, res) => {
  const sessionId = req.body?.sessionId;
  if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
    return res.status(400).json({ message: "Invalid payment session" });
  }

  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const info = session.metadata;
  if (info.userId !== req.user.id) return res.status(403).json({ message: "Access denied" });
  if (session.payment_status !== "paid") return res.status(402).json({ message: "Payment not completed" });

  const db = await getDb();
  const bookings = db.collection("bookings");
  const payments = db.collection("payments");
  await bookings.createIndex({ sessionId: 1 }, { unique: true });
  await payments.createIndex({ sessionId: 1 }, { unique: true });

  const item = await db.collection("equipment").findOne({ _id: new ObjectId(info.equipmentId) });
  const amount = session.amount_total / 100;
  const createdAt = new Date();

  const booking = await bookings.findOneAndUpdate(
    { sessionId },
    {
      $setOnInsert: {
        equipmentId: new ObjectId(info.equipmentId),
        equipmentName: item?.name,
        ownerId: item?.ownerId,
        owner: item?.owner,
        userId: req.user.id,
        customer: { name: req.user.name, email: req.user.email },
        startDate: new Date(info.startDate),
        endDate: new Date(info.endDate),
        quantity: Number(info.quantity),
        contactNumber: info.contactNumber,
        address: info.address,
        notes: info.notes ?? "",
        totalAmount: amount,
        paymentStatus: "paid",
        bookingStatus: "confirmed",
        createdAt,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await payments.updateOne(
    { sessionId },
    {
      $setOnInsert: {
        bookingId: booking._id,
        userId: req.user.id,
        ownerId: item?.ownerId,
        transactionId: session.payment_intent,
        amount,
        currency: session.currency,
        createdAt,
      },
    },
    { upsert: true }
  );

  res.json({ equipmentName: booking.equipmentName, amount, transactionId: session.payment_intent });
});

router.get("/mine", async (req, res) => {
  const db = await getDb();
  const bookings = await db.collection("bookings").find({ userId: req.user.id }).sort({ createdAt: -1 }).toArray();
  res.json(bookings);
});

export default router;