import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { env } from "../config/env.js";
import { getDb } from "../config/db.js";

const authUrl = env.clientUrls[0];
const jwks = createRemoteJWKSet(new URL(`${authUrl}/api/auth/jwks`));

export async function verifyToken(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");
  if (type !== "Bearer" || !token) {
    return res.status(401).json({ message: "Login required" });
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(token, jwks, { issuer: authUrl, audience: authUrl }));
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  // Read the user from the database so role changes and blocks apply at once
  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: new ObjectId(payload.sub) });

  if (!user) return res.status(401).json({ message: "User not found" });
  if (user.status === "blocked") {
    return res.status(403).json({ message: "Your account is blocked" });
  }

  req.user = { id: payload.sub, name: user.name, email: user.email, role: user.role };
  next();
}

function allowRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ message: "Access denied" });
    }
    next();
  };
}

export const verifyRenter = allowRole("customer");
export const verifyOwner = allowRole("owner");
export const verifyAdmin = allowRole("admin");