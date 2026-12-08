import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export function createReceiptConnection(url: string) {
  const client = postgres(url, {
    max: 5,
    connect_timeout: 5,
    idle_timeout: 20,
    prepare: false,
  });
  return { db: drizzle(client), close: () => client.end() };
}

export type ReceiptDb = ReturnType<typeof createReceiptConnection>["db"];

let connection: ReturnType<typeof createReceiptConnection> | undefined;

export function getReceiptDb(): ReceiptDb {
  if (!connection) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is required to access the receipt store");
    connection = createReceiptConnection(url);
  }
  return connection.db;
}
