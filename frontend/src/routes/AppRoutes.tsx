import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { ClientPortalLayout } from "@/pages/client/ClientPortalLayout";
import { AdminPortalLayout } from "@/pages/admin/AdminPortalLayout";
import { StaffPortalLayout } from "@/pages/staff/StaffPortalLayout";

export function AppRoutes() {
  const basename =
    typeof window !== "undefined" && window.location.pathname.startsWith("/app") ? "/app" : "/";
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        {/* Client Role Routes */}
        <Route path="/" element={<ClientPortalLayout />} />
        <Route path="/booking/*" element={<ClientPortalLayout />} />
        <Route path="/classic-booking" element={<ClientPortalLayout />} />
        <Route path="/dat-ban/*" element={<ClientPortalLayout />} />
        <Route path="/menu" element={<ClientPortalLayout />} />
        <Route path="/thuc-don" element={<ClientPortalLayout />} />
        <Route path="/lookup" element={<ClientPortalLayout />} />
        <Route path="/tra-cuu" element={<ClientPortalLayout />} />
        <Route path="/about" element={<ClientPortalLayout />} />
        <Route path="/gioi-thieu" element={<ClientPortalLayout />} />
        <Route path="/reviews" element={<ClientPortalLayout />} />
        <Route path="/danh-gia" element={<ClientPortalLayout />} />
        <Route path="/contact" element={<ClientPortalLayout />} />
        <Route path="/lien-he" element={<ClientPortalLayout />} />

        {/* Staff Role Routes */}
        <Route path="/staff/*" element={<StaffPortalLayout />} />

        {/* Admin Role Routes */}
        <Route path="/admin/*" element={<AdminPortalLayout />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

