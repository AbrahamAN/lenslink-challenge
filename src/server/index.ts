import { createApp } from "./app";
import { API_PORT } from "./config";

createApp().listen(API_PORT, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${API_PORT}`);
});
