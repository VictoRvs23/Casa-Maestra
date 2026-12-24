import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "@sketchicon/lucide";
import Icono from "../components/Icono.jsx";
import useVolver from "../hooks/useVolver.js";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useAuth } from "../context/AuthContext";
import PreguntasFrecuentes from "../components/soporte/PreguntaFrecuente.jsx";
import MisTickets from "../components/soporte/MisTickets.jsx";
import RegistroTickets from "../components/soporte/RegistroTickets.jsx";
import "../styles/Soporte.css";
import "../styles/TallerDetalle.css";

export default function Soporte() {
  const { user } = useAuth();
  const esEquipo = user?.rol === "Fundador/a" || user?.rol === "Admin";

  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { desdeDashboard, destino, etiqueta } = useVolver("/");

  const [tab, setTab] = useState(params.get("tab") === "tickets" ? "tickets" : "preguntas");

  const tabs = [{ id: "preguntas", label: "Preguntas frecuentes" }];
  if (user) {
    tabs.push({ id: "tickets", label: esEquipo ? "Tickets" : "Mis tickets" });
  }

  return (
    <div className="soporte-page">
      <Navbar />

      {desdeDashboard && (
        <div className="detalle-esquina">
          <button type="button" className="detalle-volver" aria-label={etiqueta} title={etiqueta} onClick={() => navigate(destino)}>
            <Icono icon={ArrowLeft} size={18} />
          </button>
        </div>
      )}

      <div className="soporte-hero">
        <h1>Soporte</h1>
        <p>
          {esEquipo
            ? "Gestiona las preguntas frecuentes y los tickets de los usuarios"
            : "Resuelve tus dudas sobre reservas, pagos y tu cuenta"}
        </p>
      </div>

      <div className="soporte-wrap">
        {tabs.length > 1 && (
          <div className="soporte-tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`soporte-tab ${tab === t.id ? "activo" : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {tab === "preguntas" && <PreguntasFrecuentes puedeGestionar={esEquipo} />}
        {tab === "tickets" && user && (esEquipo ? <RegistroTickets /> : <MisTickets />)}

        {!user && (
          <p className="soporte-login-aviso">
            ¿No encontraste lo que buscabas? <Link to="/login">Inicia sesión</Link> para crear un ticket.
          </p>
        )}
      </div>

      <Footer />
    </div>
  );
}