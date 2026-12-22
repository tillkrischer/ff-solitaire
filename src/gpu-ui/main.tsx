import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GpuThreeApp } from "./GpuThreeApp.tsx";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GpuThreeApp />
  </StrictMode>,
);
