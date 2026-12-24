import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Registro from "./pages/Registro.jsx";
import Inicio from "./pages/Inicio.jsx";
import Usuario from "./pages/Usuario.jsx";
import Taller from "./pages/Taller.jsx";
import Perfil from "./pages/Perfil.jsx";
import Residente from "./pages/Residente.jsx";
import Rubro from "./pages/Rubro.jsx";
import Soporte from "./pages/Soporte.jsx";
import MiPagina from "./pages/MiPagina.jsx";
import PaginaResidente from "./pages/PaginaResidente.jsx";
import Taller0 from "./pages/Taller0.jsx";
import Taller0Agenda from "./pages/Taller0Agenda.jsx";
import Taller0Horarios from "./pages/Taller0Horarios.jsx";
import TallerDetalle from "./pages/TallerDetalle.jsx";
import MisSolicitudes from "./pages/MisSolicitudes.jsx";
import MiAgenda from "./pages/MiAgenda.jsx";
import OlvideClave from "./pages/OlvideClave.jsx";
import RestablecerClave from "./pages/RestablecerClave.jsx";
import Pagos from "./pages/Pagos.jsx";
import Eventos from "./pages/Eventos.jsx";
import EventoDetalle from "./pages/EventoDetalle.jsx";
import EventosAdmin from "./pages/EventosAdmin.jsx";
import MisSolicitudesEvento from "./pages/MisSolicitudesEvento.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import DashboardActividad from "./pages/DashboardActividad.jsx";

function App() {
  return (
    <Router>
      <Routes>
        {/* Ruta de Inicio */}
        <Route path="/" element={<Inicio />} />

        {/* Ruta de Rubro */}
        <Route path="/rubros/:id_rubro" element={<Rubro />} />

        {/* Ruta de Login */}
        <Route path="/login" element={<Login />} />

        {/* Recuperación de contraseña */}
        <Route path="/olvide-clave" element={<OlvideClave />} />
        <Route path="/restablecer-clave" element={<RestablecerClave />} />

        {/* Ruta de Registro */}
        <Route path="/registro" element={<Registro />} />

        {/* Ruta de Residentes */}
        <Route path="/residentes" element={<Residente />} />

        {/* Ruta de Página de Residente */}
        <Route path="/residentes/:slug" element={<PaginaResidente />} />

        {/* Ruta de Mi Página */}
        <Route path="/mi-pagina" element={<MiPagina />} />

        {/* Ruta de Mi Agenda */}
        <Route path="/mi-agenda" element={<MiAgenda />} />

        {/* Rutas de Talleres */}
        <Route path="/talleres" element={<Taller />} />
        <Route path="/talleres/arriendos" element={<Navigate to="/pagos" replace />} />
        <Route path="/talleres/solicitudes" element={<MisSolicitudes />} />
        <Route path="/talleres/:id_taller" element={<TallerDetalle />} />

        {/* Rutas de Taller 0 */}
        <Route path="/taller0" element={<Taller0 />} />
        <Route path="/taller0/agenda" element={<Taller0Agenda />} />
        <Route path="/taller0/horarios" element={<Taller0Horarios />} />
        <Route path="/taller0/reservas" element={<Navigate to="/pagos" replace />} />

        {/* Ruta de Soporte */}
        <Route path="/soporte" element={<Soporte />} />

        {/* Ruta de Usuarios */}
        <Route path="/usuarios" element={<Usuario />} />

        {/* Rutas de Eventos */}
        <Route path="/eventos" element={<Eventos />} />
        <Route path="/eventos/solicitudes" element={<MisSolicitudesEvento />} />
        <Route path="/eventos/gestionar" element={<EventosAdmin />} />
        <Route path="/eventos/:id_evento" element={<EventoDetalle />} />

        {/* Rutas del Dashboard */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/dashboard/actividad" element={<DashboardActividad />} />

        {/* Ruta de Pagos */}
        <Route path="/pagos" element={<Pagos />} />

        {/* Ruta de Perfil */}
        <Route path="/perfil" element={<Perfil />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;