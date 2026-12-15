import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { getDb } from "./config/db.js";
import { notFound, errorHandler } from "./middleware/error.js";
import userRoutes from "./routes/users.js";
import equipmentRoutes from "./routes/equipment.js";
import favoriteRoutes from "./routes/favorites.js";
import bookingRoutes from "./routes/bookings.js";
import adminRoutes from "./routes/admin.js";
import analyticsRoutes from "./routes/analytics.js";
const app = express();

app.use(cors({ origin: env.clientUrls }));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "RigYard API is running" });
});

app.get("/api/health", async (req, res) => {
  const db = await getDb();
  await db.command({ ping: 1 });
  res.json({ status: "ok", database: "connected" });
});

app.use("/api/users", userRoutes);
app.use("/api/equipment", equipmentRoutes);

app.use("/api/favorites", favoriteRoutes);

app.use("/api/bookings", bookingRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/analytics", analyticsRoutes);

app.use(notFound);
app.use(errorHandler);

// Vercel uses the exported app. Locally we start a server.
if (!process.env.VERCEL) {
  app.listen(env.port, () => console.log(`Server running on port ${env.port}`));
}

export default app;