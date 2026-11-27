import { DATABASE_PATH } from "../config";
import { createDb } from "./client";
import { seed } from "./seed";

await seed(createDb(DATABASE_PATH));
console.log(`Reset ${DATABASE_PATH} to the demo data`);
