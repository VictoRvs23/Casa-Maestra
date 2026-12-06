import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import CampoContrasena from "../components/CampoContrasena.jsx";
import "../styles/Login.css";
import { useAlerta } from "../context/AlertaContext.jsx";
import { restablecerClaveService } from "../services/auth.services.js";

const RestablecerClave = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";

  const [contraseña, setContraseña] = useState("");
  const [repetir, setRepetir] = useState("");
  const [enviando, setEnviando] = useState(false);

  const { alerta } = useAlerta();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (contraseña !== repetir) {
      alerta("Las contraseñas no coinciden.", { tipo: "advertencia" });
      return;
    }

    setEnviando(true);
    try {
      await restablecerClaveService(token, contraseña);
      await alerta("Tu contraseña se actualizó. Ya puedes iniciar sesión.", {
        tipo: "exito",
        titulo: "Contraseña actualizada",
      });
      navigate("/login");
    } catch (err) {
      alerta(typeof err === "string" ? err : "No se pudo cambiar la contraseña.", {
        tipo: "error",
        titulo: "No pudimos cambiar tu contraseña",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <AuthLayout>
      <div className="login-content">
        <h1 className="login-title">Nueva contraseña</h1>

        {!token ? (
          <>
            <p className="login-subtitle">Este enlace no es válido. Solicita uno nuevo.</p>
            <p className="register-prompt">
              <Link to="/olvide-clave">Solicitar un enlace nuevo</Link>
            </p>
          </>
        ) : (
          <>
            <p className="login-subtitle">Elige una contraseña de al menos 8 caracteres.</p>

            <form className="login-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="nueva">Nueva contraseña</label>
                <CampoContrasena
                  id="nueva"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={contraseña}
                  onChange={(e) => setContraseña(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="repetir">Repite la contraseña</label>
                <CampoContrasena
                  id="repetir"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={repetir}
                  onChange={(e) => setRepetir(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                />
              </div>

              <button type="submit" className="login-btn" disabled={enviando}>
                {enviando ? "Guardando..." : "Guardar contraseña"}
              </button>
            </form>

            <p className="register-prompt">
              ¿El enlace venció? <Link to="/olvide-clave">Solicita uno nuevo</Link>
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
};

export default RestablecerClave;