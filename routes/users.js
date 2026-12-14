import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../config/db.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();
router.use(verifyToken);

async function findProfile(id) {
  const db = await getDb();
  return db.collection("user").findOne(
    { _id: new ObjectId(id) },
    { projection: { _id: 0, name: 1, email: 1, image: 1, phone: 1, address: 1, role: 1 } }
  );
}

router.get("/me", async (req, res) => {
  res.json(await findProfile(req.user.id));
});

router.patch("/me", async (req, res) => {
  // Only these fields can change, so nobody can edit their role
  const update = {};
  for (const key of ["name", "image", "phone", "address"]) {
    if (typeof req.body?.[key] === "string") update[key] = req.body[key].trim().slice(0, 300);
  }

  if (!update.name) return res.status(400).json({ message: "Name is required" });
  if (update.image && !/^https?:\/\//.test(update.image)) {
    return res.status(400).json({ message: "Photo must be a web link" });
  }

  const db = await getDb();
  await db.collection("user").updateOne(
    { _id: new ObjectId(req.user.id) },
    { $set: { ...update, updatedAt: new Date() } }
  );
  res.json(await findProfile(req.user.id));
});

export default router;