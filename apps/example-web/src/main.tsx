import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./index.css";

const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
const followSystemTheme = () => document.documentElement.classList.toggle("dark", prefersDark.matches);
followSystemTheme();
prefersDark.addEventListener("change", followSystemTheme);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App gitbackKey={import.meta.env.VITE_GITBACK_KEY} gitbackBaseUrl={import.meta.env.VITE_GITBACK_BASE_URL} />
  </StrictMode>,
);
