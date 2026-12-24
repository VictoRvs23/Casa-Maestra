import React from "react";
import { createContext, useState, useContext, useEffect, useCallback, useRef } from "react";
import { loginService, renovarSesionService } from "../services/auth.services";

const limpiarSesion = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
};

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const ultimaRenovacion = useRef(0);

  const refrescarSesion = useCallback(async () => {
    const almacen = localStorage.getItem("token") ? localStorage : sessionStorage;
    if (!almacen.getItem("token")) return;
    ultimaRenovacion.current = Date.now();
    try {
      const data = await renovarSesionService();
      const nuevo = JSON.stringify(data.usuario);
      if (almacen.getItem("user") === nuevo) return;
      almacen.setItem("token", data.token);
      almacen.setItem("user", nuevo);
      setUser(data.usuario);
    } catch (error) {
      console.error("No se pudo renovar la sesión:", error);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    const savedUser = localStorage.getItem("user") || sessionStorage.getItem("user");

    try {
      if (token && savedUser && savedUser !== "undefined") {
        setUser(JSON.parse(savedUser));
        refrescarSesion();
      }
    } catch (error) {
      console.error("Error al leer el usuario guardado:", error);
      limpiarSesion();
    }

    setLoading(false);
}, [refrescarSesion]);

  useEffect(() => {
    const alVolver = () => {
      if (Date.now() - ultimaRenovacion.current > 60000) refrescarSesion();
    };
    window.addEventListener("focus", alVolver);
    return () => window.removeEventListener("focus", alVolver);
  }, [refrescarSesion]);

  useEffect(() => {
    if (!user) return undefined;
    const latido = setInterval(() => {
      if (document.visibilityState === "visible") refrescarSesion();
    }, 120000);
    return () => clearInterval(latido);
  }, [user, refrescarSesion]);

  const login = async (email, password, recordarme = false) => {
    const data = await loginService({ email, contraseña: password });
    limpiarSesion();
    const almacen = recordarme ? localStorage : sessionStorage;
    almacen.setItem("token", data.token);
    almacen.setItem("user", JSON.stringify(data.usuario));
    setUser(data.usuario);
    return data.usuario;
  };

  const logout = () => {
    limpiarSesion();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, refrescarSesion }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);