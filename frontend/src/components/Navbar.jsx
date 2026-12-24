import React, { useState, useRef, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import logoCasaMaestra from "../assets/logoCasaMaestra.png";
import { IoPersonCircleOutline, IoMenu, IoClose } from "react-icons/io5";
import { useAuth } from "../context/AuthContext.jsx";
import Notificaciones from "./Notificaciones.jsx";
import useSwitchModulo from "../hooks/useSwitchModulo.js";
import "../styles/Tema.css";
import "../styles/Navbar.css";

const Navbar = () => {
    const { user, logout } = useAuth();
    const { talleresHabilitado } = useSwitchModulo();
    const esStaff = user?.rol === "Admin" || user?.rol === "Fundador/a";
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [navAbierto, setNavAbierto] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleLogout = () => {
        setMenuOpen(false);
        logout();
        navigate("/");
    };

    return (
        <>
        <nav className="navbar-container">
            <div className="navbar-left">
                <Link to="/">
                    <div
                        className="navbar-logo"
                        style={{ WebkitMaskImage: `url(${logoCasaMaestra})`, maskImage: `url(${logoCasaMaestra})` }}
                        role="img"
                        aria-label="Logo Casa Maestra"
                    />
                </Link>
                <button
                    type="button"
                    className="navbar-toggle"
                    aria-label={navAbierto ? "Cerrar menú" : "Abrir menú"}
                    aria-expanded={navAbierto}
                    onClick={() => setNavAbierto((v) => !v)}
                >
                    {navAbierto ? <IoClose size={24} /> : <IoMenu size={24} />}
                </button>
                <ul
                    className={`navbar-links${navAbierto ? " abierto" : ""}`}
                    onClick={() => setNavAbierto(false)}
                >
                    <li><NavLink to="/residentes" className={({ isActive }) => (isActive ? "activo" : "")}>Residentes</NavLink></li>
                    {(talleresHabilitado || esStaff) && (
                        <li><NavLink to="/talleres" className={({ isActive }) => (isActive ? "activo" : "")}>Talleres{!talleresHabilitado && " (oculto)"}</NavLink></li>
                    )}
                    <li><NavLink to="/taller0" className={({ isActive }) => (isActive ? "activo" : "")}>Taller 0</NavLink></li>
                    <li><NavLink to="/soporte" className={({ isActive }) => (isActive ? "activo" : "")}>Soporte</NavLink></li>
                    {(user?.rol === "Residente" || user?.es_residente) && (
                        <li><NavLink to="/mi-pagina" className={({ isActive }) => (isActive ? "activo" : "")}>Mi página</NavLink></li>
                    )}
                    {(user?.rol === "Residente" || user?.es_residente) && (
                        <li><NavLink to="/mi-agenda" className={({ isActive }) => (isActive ? "activo" : "")}>Mi agenda</NavLink></li>
                    )}
                    <li><NavLink to="/eventos" className={({ isActive }) => (isActive ? "activo" : "")}>Eventos</NavLink></li>
                    {user?.rol === "Admin" || user?.rol === "Fundador/a" || user?.rol === "Residente" || user?.rol === "Tallerista" || user?.pagos_habilitado ? (
                        <li><NavLink to="/pagos" className={({ isActive }) => (isActive ? "activo" : "")}>Pagos</NavLink></li>
                    ) : null}
                    {(user?.rol === "Admin" || user?.rol === "Fundador/a") && (
                        <li><NavLink to="/usuarios" className={({ isActive }) => (isActive ? "activo" : "")}>Usuarios</NavLink></li>
                    )}
                    {(user?.rol === "Admin" || user?.rol === "Fundador/a") && (
                        <li><NavLink to="/dashboard" className={({ isActive }) => (isActive ? "activo" : "")}>Dashboard</NavLink></li>
                    )}
                </ul>
            </div>

            <div className="navbar-right">
                {user && <Notificaciones />}

                {user ? (
                    <div className="account-menu" ref={menuRef}>
                        <button className="nav-account-btn" onClick={() => setMenuOpen((v) => !v)}>
                            <IoPersonCircleOutline size={22} /> Mi Cuenta
                        </button>

                        {menuOpen && (
                            <div className="account-dropdown">
                                <div className="account-dropdown-username">
                                    {user.nombre_usuario || user.nombre}
                                </div>
                                <div className="account-dropdown-divider"></div>
                                <Link to="/perfil?tab=datos-personales" className="account-dropdown-item" onClick={() => setMenuOpen(false)}>
                                    Datos Personales
                                </Link>
                                <Link to="/perfil?tab=seguridad" className="account-dropdown-item" onClick={() => setMenuOpen(false)}>
                                    Seguridad
                                </Link>
                                <Link to="/perfil?tab=citas" className="account-dropdown-item" onClick={() => setMenuOpen(false)}>
                                    Mis Citas
                                </Link>
                                <Link to="/perfil?tab=seguidos" className="account-dropdown-item" onClick={() => setMenuOpen(false)}>
                                    Mis Seguidos
                                </Link>
                                <div className="account-dropdown-divider"></div>
                                <button className="account-dropdown-item account-dropdown-logout" onClick={handleLogout}>
                                    Cerrar Sesión
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <Link to="/login" className="nav-login-btn">
                        <IoPersonCircleOutline size={22} /> Registrar/Iniciar Sesion
                    </Link>
                )}
            </div>
        </nav>
        <div className="divisor-hojas" role="presentation" aria-hidden="true" />
        </>
    );
};

export default Navbar;