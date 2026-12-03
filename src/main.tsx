import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./upgrades.css";
import "./workspace-polish.css";
import "./components/home-workspace.css";
import "./components/buddy-studio.css";
import "./account/account.css";
import "./setup.css";
import "./components/dashboard-career-profile.css";
import "./components/journey-preferences.css";
import "./glass.css";
import { BackgroundProvider } from "./background/Background";
import "./background/background.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BackgroundProvider><App /></BackgroundProvider>
  </React.StrictMode>,
);
