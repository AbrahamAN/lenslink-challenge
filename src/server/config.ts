// Deliberately not PORT: dev tools set that for the web server, and the API would collide with it.
export const API_PORT = Number(process.env.API_PORT ?? 3001);

/** Public address of the web app, used for links in messages. */
export const APP_URL = process.env.APP_URL ?? "http://localhost:5173";

export const DATABASE_PATH = process.env.DATABASE_PATH ?? "data/lenslink.db";
