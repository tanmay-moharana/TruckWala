import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { presencePlugin } from "./vite.presence.ts";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), presencePlugin()],
});
