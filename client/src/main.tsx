import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

async function start() {
  if (import.meta.env.VITE_STATIC_DEMO === "true") {
    const { installStaticApi } = await import("./demo/staticApi");
    installStaticApi();
  }
  createRoot(document.getElementById("root")!).render(<App />);
}

start();
