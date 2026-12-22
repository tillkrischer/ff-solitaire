import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/ff-solitaire/",
  plugins: [react()],
  build: {
    rollupOptions: {
      // The current UI, and the previous one at /ff-solitaire/classic/.
      input: ["index.html", "classic/index.html"],
    },
  },
});
