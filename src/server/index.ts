import { createApp } from "./app";
import { API_PORT, DATABASE_PATH } from "./config";
import { createDb } from "./db/client";
import { seedIfEmpty } from "./db/seed";
import { sendDueReminders } from "./services/reminders";

const db = createDb(DATABASE_PATH);
await seedIfEmpty(db);

// An in-process timer is enough for one server; several would need a shared job runner.
const remind = () => {
  try {
    sendDueReminders(db);
  } catch (error) {
    // A failed run is retried on the next tick; it must not stop the server.
    console.error(error);
  }
};
remind();
setInterval(remind, 60 * 1000);

createApp(db).listen(API_PORT, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${API_PORT}`);
});
