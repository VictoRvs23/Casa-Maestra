import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import "../styles/Login.css";
import { useAlerta } from "../context/AlertaContext.jsx";
import { olvideClaveService } from "../services/auth.services.js";

const OlvideClave = () => {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const { alerta } = useAlerta();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      await olvideClaveService(email);
      setEnviado(true);
    } catch (err) {
      alerta(typeof err === "string" ? err : "No se pudo enviar la solicitud.", { tipo: "error" });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthLayout>
      <div className="login-content">
        <h1 className="login-title">Recupera tu cuenta</h1>

        {!enviado ? (
          <>
            <p className="login-subtitle">
              Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva contraseña.
            </p>

            <form className="login-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="email">Correo Electrónico</label>
                <input
                  id="email"
                  type="email"
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="login-btn" disabled={enviando}>
                {enviando ? "Enviando..." : "Enviar enlace"}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="login-subtitle">
              Si <strong>{email}</strong> está registrado, te enviamos un enlace para crear una nueva
              contraseña. Revisa tu bandeja de entrada y la carpeta de spam. El enlace vence en 1 hora.
            </p>

          </>
        )}

        <p className="register-prompt">
          <Link to="/login">Volver a iniciar sesión</Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default OlvideClave;