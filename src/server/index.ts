import { createApp } from "./app";
import { API_PORT, DATABASE_PATH } from "./config";
import { createDb } from "./db/client";
import { seedIfEmpty } from "./db/seed";

const db = createDb(DATABASE_PATH);
await seedIfEmpty(db);

createApp(db).listen(API_PORT, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${API_PORT}`);
});
