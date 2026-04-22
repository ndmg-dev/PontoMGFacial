import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { setActorData } from "./config";

// Importação das suas páginas
import Login from "./pages/Login";
import Dashboard from "./pages/admin/Dashboard";
import Team from "./pages/admin/Team";
import Profile from "./pages/admin/Profile";
import Reports from "./pages/admin/Reports";
import Layout from "./components/layout/Layout";
import AdminFaceRegister from "./components/AdminFaceRegister";
import PunchClock from "./pages/admin/PunchClock";
import SettingsPage from "./pages/admin/Settings";

export default function App() {
  const [auth, setAuth] = React.useState<boolean>(false);
  const [loading, setLoading] = React.useState<boolean>(true);

  React.useEffect(() => {
    const token = localStorage.getItem("lookin_token");
    if (token) {
      setAuth(true);
    } else {
      setAuth(false);
    }
    setLoading(false);
  }, []);

  if (loading) return null;

  return (
    <BrowserRouter>
      <Routes>
        {auth ? (
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/admin/dashboard" />} />
            <Route path="/admin/dashboard" element={<Dashboard />} />
            <Route path="/registrar-ponto" element={<PunchClock />} />
            <Route path="/admin/equipe" element={<Team />} />
            <Route path="/admin/biometria" element={<AdminFaceRegister />} />
            <Route path="/admin/perfil" element={<Profile />} />
            <Route path="/admin/relatorios" element={<Reports />} />
            <Route path="/admin/config" element={<SettingsPage />} />

            <Route path="*" element={<Navigate to="/admin/dashboard" />} />
          </Route>
        ) : (
          <>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Navigate to="/login" />} />
          </>
        )}
      </Routes>
    </BrowserRouter>
  );
}
