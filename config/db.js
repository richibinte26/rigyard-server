import { MongoClient, ServerApiVersion } from "mongodb";
import { attachDatabasePool } from "@vercel/functions";
import { env } from "./env.js";

let clientPromise;

// Reuses one connection, which matters on serverless hosting.
export async function getDb() {
  if (!env.mongoUri) throw new Error("MONGODB_URI is not set");

  if (!clientPromise) {
    const client = new MongoClient(env.mongoUri, {
      serverApi: { version: ServerApiVersion.v1, deprecationErrors: true },
      maxPoolSize: 5,
      maxIdleTimeMS: 10000,
    });
    // Closes idle connections before Vercel pauses the function
    attachDatabasePool(client);

    clientPromise = client.connect().catch((error) => {
      clientPromise = undefined;
      throw error;
    });
  }

  const client = await clientPromise;
  return client.db(env.dbName);
}