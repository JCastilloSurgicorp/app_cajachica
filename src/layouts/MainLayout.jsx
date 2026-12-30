import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { useUserStore } from '../store/userStore';
import { useCatalogoStore } from '../store/catalogoStore';
import { fetchAuth } from '../utils/fetchAuth';

const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/**
 * Layout principal que envuelve toda la aplicación después del Login
 * Incluye el Header superior y el Sidebar lateral responsivo.
 */
const MainLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const { user, updateUser } = useUserStore();
  const usuarioId = user?.id;
  const { cargarCatalogos } = useCatalogoStore();

  // Carga de catálogos al inicio de la aplicación
  useEffect(() => {
    cargarCatalogos();
  }, [cargarCatalogos]);

  // Al abrir la app se vuelven a leer las áreas a cargo y los grupos, para que un cambio en el admin no exija cerrar sesión
  useEffect(() => {
    if (!usuarioId) return;
    fetchAuth(`${API_URL}/users/${usuarioId}/?format=json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((datos) => {
        if (!Array.isArray(datos?.areas_a_cargo) || useUserStore.getState().user?.id !== usuarioId) return;
        updateUser({
          areas_a_cargo: datos.areas_a_cargo.map((a) => a.nombre),
          ...(Array.isArray(datos.groups_nombres) && { groups: datos.groups_nombres }),
        });
      })
      .catch(() => console.warn('No se pudieron actualizar las áreas a cargo y los grupos del usuario.'));
  }, [usuarioId, updateUser]);

  // Función para colapsar/expandir el sidebar
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="flex h-screen bg-[--color-brand-light] overflow-hidden font-sans m-0 p-0">
      {/* Sidebar lateral responsivo */}
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />

      {/* Área de contenido principal */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Header superior */}
        <Header
          user={user}
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
        />

        {/* Área de contenido dinámico (vistas) */}
        <main className="flex-1 relative overflow-y-auto focus:outline-none p-0">
          <div className="w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;

