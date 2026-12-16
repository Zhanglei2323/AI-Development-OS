import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// 框架设计令牌（单一事实源：直接消费 design/styles/*）
import "../../design/styles/apple-spatial/tokens.css";
import "../../design/styles/precision-workspace/tokens.css";
import "../../design/styles/spatial-intelligence/tokens.css";
import "../../design/styles/refined-mobile/tokens.css";
import "../../design/styles/immersive-motion/tokens.css";
import "../../design/styles/editorial-modernism/tokens.css";
import "./styles/lab.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
