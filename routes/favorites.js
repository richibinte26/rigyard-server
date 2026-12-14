import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken, verifyRenter } from "../middleware/auth.js";

const router = Router();
router.use(verifyToken, verifyRenter);

router.param("equipmentId", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(404).json({ message: "Equipment not found" });
  }
  req.equipmentId = new ObjectId(id);
  next();
});

// The customer's favorites, joined with the equipment details
router.get("/", async (req, res) => {
  const db = await getDb();
  const items = await db
    .collection("favorites")
    .aggregate([
      { $match: { userId: req.user.id } },
      { $sort: { createdAt: -1 } },
      { $lookup: { from: "equipment", localField: "equipmentId", foreignField: "_id", as: "equipment" } },
      { $unwind: "$equipment" },
      { $match: { "equipment.status": "approved" } },
    ])
    .toArray();
  res.json(items);
});

router.get("/:equipmentId", async (req, res) => {
  const db = await getDb();
  const favorite = await db.collection("favorites").findOne({ userId: req.user.id, equipmentId: req.equipmentId });
  res.json({ isFavorite: Boolean(favorite) });
});

router.post("/:equipmentId", async (req, res) => {
  const db = await getDb();
  const item = await db.collection("equipment").findOne({ _id: req.equipmentId, status: "approved" });
  if (!item) return res.status(404).json({ message: "Equipment not found" });

  // Upsert, so the same item is never saved twice
  await db.collection("favorites").updateOne(
    { userId: req.user.id, equipmentId: req.equipmentId },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  res.status(201).json({ isFavorite: true });
});

router.delete("/:equipmentId", async (req, res) => {
  const db = await getDb();
  await db.collection("favorites").deleteOne({ userId: req.user.id, equipmentId: req.equipmentId });
  res.json({ isFavorite: false });
});

export default router;