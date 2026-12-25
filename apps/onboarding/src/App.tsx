import { useAnalyticsShell } from "@tbe/analytics/react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";

import Onboarding from "./pages/Onboarding";

function RouterAnalytics() {
  const location = useLocation();
  useAnalyticsShell({
    appId: "onboarding",
    measurementId: import.meta.env.VITE_ANALYTICS_ID || "",
    url: `${location.pathname}${location.search}`,
    userId: new URLSearchParams(location.search).get("userId"),
  });
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <RouterAnalytics />
      <Routes>
        <Route path="/" element={<Onboarding />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
