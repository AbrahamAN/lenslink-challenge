// Deliberately not PORT: dev tools set that for the web server, and the API would collide with it.
export const API_PORT = Number(process.env.API_PORT ?? 3001);

export const DATABASE_PATH = process.env.DATABASE_PATH ?? "data/lenslink.db";
