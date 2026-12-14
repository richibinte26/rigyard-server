import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken, verifyOwner, verifyAdmin } from "../middleware/auth.js";
import { validateEquipment, STATUSES } from "../models/equipment.js";

const router = Router();

const collection = async () => (await getDb()).collection("equipment");

// Rejects malformed ids before they reach MongoDB
router.param("id", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(404).json({ message: "Equipment not found" });
  }
  req.equipmentId = new ObjectId(id);
  next();
});

const isOwnerOf = (user, item) => user.role === "owner" && item.ownerId === user.id;
const canManage = (user, item) => user.role === "admin" || isOwnerOf(user, item);

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { rentalPrice: 1, createdAt: -1 },
  price_desc: { rentalPrice: -1, createdAt: -1 },
};

// Treats user input as plain text inside a regular expression
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Builds the MongoDB filter from the query string. Empty values are ignored
function buildFilter(query) {
  const value = (key) => (typeof query[key] === "string" ? query[key].trim() : "");
  const filter = { status: "approved" };

  const search = value("search");
  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" };
    filter.$or = [{ name: pattern }, { location: pattern }, { category: pattern }];
  }

  if (value("category")) filter.category = value("category");
  if (value("type")) filter.rentalType = value("type");

  const price = {};
  const min = Number(value("minPrice") || NaN);
  const max = Number(value("maxPrice") || NaN);
  if (Number.isFinite(min)) price.$gte = min;
  if (Number.isFinite(max)) price.$lte = max;
  if (Object.keys(price).length) filter.rentalPrice = price;

  if (value("availability") === "available") filter.quantity = { $gt: 0 };
  if (value("availability") === "unavailable") filter.quantity = 0;

  return filter;
}

// Public: search, filter and sort approved equipment (?limit=6 for the home page)
router.get("/", async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const sort = Object.hasOwn(SORTS, req.query.sort) ? SORTS[req.query.sort] : SORTS.newest;

  const items = await (await collection())
    .find(buildFilter(req.query), { projection: { ownerId: 0, owner: 0, terms: 0 } })
    .sort(sort)
    .limit(limit)
    .toArray();
  res.json(items);
});

// Owner: own equipment with any status
router.get("/mine", verifyToken, verifyOwner, async (req, res) => {
  const items = await (await collection())
    .find({ ownerId: req.user.id })
    .sort({ createdAt: -1 })
    .toArray();
  res.json(items);
});

// Admin: everything
router.get("/manage", verifyToken, verifyAdmin, async (req, res) => {
  const items = await (await collection()).find().sort({ createdAt: -1 }).toArray();
  res.json(items);
});

// Logged in: details. Unapproved items are visible only to their owner and admins
router.get("/:id", verifyToken, async (req, res) => {
  const item = await (await collection()).findOne({ _id: req.equipmentId });
  if (!item || (item.status !== "approved" && !canManage(req.user, item))) {
    return res.status(404).json({ message: "Equipment not found" });
  }
  res.json(item);
});

router.post("/", verifyToken, verifyOwner, async (req, res) => {
  const { data, errors } = validateEquipment(req.body);
  if (errors.length) {
    return res.status(400).json({ message: `Invalid fields: ${errors.join(", ")}` });
  }

  const now = new Date();
  const item = {
    ...data,
    status: "pending",
    ownerId: req.user.id,
    owner: { name: req.user.name, email: req.user.email },
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await (await collection()).insertOne(item);
  res.status(201).json({ ...item, _id: insertedId });
});

// Owner or admin. An owner's edit goes back to pending for re-approval
router.patch("/:id", verifyToken, async (req, res) => {
  const equipment = await collection();
  const item = await equipment.findOne({ _id: req.equipmentId });
  if (!item) return res.status(404).json({ message: "Equipment not found" });
  if (!canManage(req.user, item)) return res.status(403).json({ message: "Access denied" });

  const { data, errors } = validateEquipment(req.body, { partial: true });
  if (errors.length) {
    return res.status(400).json({ message: `Invalid fields: ${errors.join(", ")}` });
  }
  if (!Object.keys(data).length) {
    return res.status(400).json({ message: "Nothing to update" });
  }

  if (req.user.role === "owner") data.status = "pending";
  data.updatedAt = new Date();

  const updated = await equipment.findOneAndUpdate(
    { _id: req.equipmentId },
    { $set: data },
    { returnDocument: "after" }
  );
  res.json(updated);
});

// Admin: approve or reject
router.patch("/:id/status", verifyToken, verifyAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const updated = await (await collection()).findOneAndUpdate(
    { _id: req.equipmentId },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) return res.status(404).json({ message: "Equipment not found" });
  res.json(updated);
});

router.delete("/:id", verifyToken, async (req, res) => {
  const equipment = await collection();
  const item = await equipment.findOne({ _id: req.equipmentId });
  if (!item) return res.status(404).json({ message: "Equipment not found" });
  if (!canManage(req.user, item)) return res.status(403).json({ message: "Access denied" });

  await equipment.deleteOne({ _id: req.equipmentId });
  res.json({ message: "Equipment deleted" });
});

export default router;