import { MongoClient, ServerApiVersion } from "mongodb";
import { env } from "./env.js";

let clientPromise;

// Reuses one connection, which matters on serverless hosting.
export async function getDb() {
  if (!env.mongoUri) throw new Error("MONGODB_URI is not set");

  if (!clientPromise) {
    const client = new MongoClient(env.mongoUri, {
      serverApi: { version: ServerApiVersion.v1, deprecationErrors: true },
    });
    clientPromise = client.connect().catch((error) => {
      clientPromise = undefined;
      throw error;
    });
  }

  const client = await clientPromise;
  return client.db(env.dbName);
}