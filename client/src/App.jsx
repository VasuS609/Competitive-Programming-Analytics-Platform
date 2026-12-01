
import Dashboard from "./pages/Dashboards/Dashboard";
import { lazy, Suspense } from "react";
import {Route, Routes } from "react-router-dom";

const DetailedData = lazy(() => import("./pages/DetailedData/DetailedData"));


function App() {
  return (

    <div>
      <Suspense fallback={<p className="status-panel" role="status">Loading dashboard…</p>}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/progress" element={<Dashboard progress />} />
        <Route path="/detailed" element={<DetailedData />} />
      </Routes>
      </Suspense>
    </div>

    
  );
}
export default App;
