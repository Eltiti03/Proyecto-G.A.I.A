import React, { ReactNode, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import unilibreLogo from '../../assets/images/unilibre-logo.png';
import { useAuth } from '../contexts/AuthContext';
import { OpcionesIAModal } from './OpcionesIAModal';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  CalendarCog,
  Layers,
  DoorOpen,
  WandSparkles,
  ChevronDown,
  ChevronRight,
  PanelRight,
  LogOut,
  Settings2,
} from 'lucide-react';

interface SidebarProps {
  isDrawerOpen: boolean;
  onDrawerToggle: (isOpen: boolean) => void;
  profile: {
    username: string;
    email: string;
  };
  children?: ReactNode;
}

const Sidebar: React.FC<SidebarProps> = ({ isDrawerOpen, onDrawerToggle, profile, children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [showOpciones, setShowOpciones] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // En móvil el sidebar es un drawer flotante: al navegar se cierra.
  const go = (path: string) => {
    navigate(path);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) onDrawerToggle(false);
  };

  const menuItems = [
    { name: 'DashBoard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Academico', path: '/academico', icon: GraduationCap },
    { name: 'Profesores', path: '/profesores', icon: Users },
    { name: 'Programacion academica', path: '/calendario', icon: CalendarCog },
    { name: 'Programas', path: '/programas', icon: Layers },
    { name: 'Salones', path: '/salones', icon: DoorOpen },
  ];

  const toolItems = [
    { name: 'Asistente IA', path: '/asistente-ia', icon: WandSparkles },
  ];

  const getInitials = (name: string) => {
    if (!name) return 'SA';
    const parts = name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="flex w-full min-h-screen bg-[#F9FAFB]">
      {/* Scrim solo en móvil cuando el drawer está abierto */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => onDrawerToggle(false)}
          aria-hidden
        />
      )}
      <aside
        className={`flex-shrink-0 flex flex-col bg-[#000000] text-[#FFFFFF]
          border-r border-[#1a1a1a] font-inter overflow-x-hidden
          fixed inset-y-0 left-0 z-40 w-[247px] transition-transform duration-300 ease-in-out
          lg:static lg:z-20 lg:transition-all
          ${isDrawerOpen ? 'translate-x-0 lg:w-[247px]' : '-translate-x-full lg:translate-x-0 lg:w-[72px]'}`}
      >
        <div className="flex items-center gap-3 mt-5 mb-6 px-[21px] whitespace-nowrap">
          <div className="w-[30px] h-[30px] rounded-lg bg-white flex-shrink-0 flex items-center justify-center overflow-hidden">
            <img src={unilibreLogo} alt="Logo Unilibre" className="w-full h-full object-contain" />
          </div>
          <div className={`flex flex-col transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
            <span className="text-[12px] font-bold leading-[15px]">Programador academico</span>
            <span className="text-[12px] font-medium leading-[15px] text-[#9E9E9E]">Facultad de ingenieria</span>
          </div>
        </div>

        <div className={`h-[1px] bg-[#616161] mb-4 opacity-50 mx-[16px] transition-all duration-300`}></div>

        <div className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-[10px]">
          <span className={`text-[12px] font-medium leading-[15px] text-[#9E9E9E] px-[16px] whitespace-nowrap overflow-hidden transition-all duration-300 ${isDrawerOpen ? 'opacity-100 h-[15px] mb-2' : 'opacity-0 h-0 mb-0'}`}>Main menu</span>

          <nav className="flex flex-col gap-1 w-full">
            {menuItems.map((item) => {
              const isActive = location.pathname.startsWith(item.path);
              return (
                <button
                  key={item.path}
                  onClick={() => go(item.path)}
                  className={`relative flex items-center w-full px-[16px] h-[40px] rounded-lg transition-all duration-150 overflow-hidden
                    ${isActive
                      ? 'bg-primario/15 text-white'
                      : 'text-[#9E9E9E] hover:bg-[#1a1a1a] hover:text-[#e0e0e0]'
                    }`}
                  title={!isDrawerOpen ? item.name : undefined}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[22px] w-[3px] rounded-r-full bg-primario" />
                  )}
                  <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors duration-150 ${isActive ? 'text-primario' : ''}`} />
                  <span className={`ml-[10px] text-[12px] font-bold leading-[15px] whitespace-nowrap transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
                    {item.name}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 mb-2 flex flex-col w-full whitespace-nowrap">
            <div className={`h-[1px] bg-[#616161] mb-4 opacity-50 mx-[6px] transition-all duration-300`}></div>
            <span className={`text-[12px] font-medium leading-[15px] text-[#9E9E9E] px-[16px] overflow-hidden transition-all duration-300 ${isDrawerOpen ? 'opacity-100 h-[15px]' : 'opacity-0 h-0'}`}>Herramientas</span>
          </div>

          <nav className="flex flex-col gap-1 w-full">
            {toolItems.map((item) => {
              const isActive = location.pathname.startsWith(item.path);
              return (
                <button
                  key={item.path}
                  onClick={() => go(item.path)}
                  className={`relative flex items-center w-full px-[16px] h-[40px] rounded-lg transition-all duration-150 overflow-hidden
                    ${isActive
                      ? 'bg-primario/15 text-white'
                      : 'text-[#9E9E9E] hover:bg-[#1a1a1a] hover:text-[#e0e0e0]'
                    }`}
                  title={!isDrawerOpen ? item.name : undefined}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[22px] w-[3px] rounded-r-full bg-primario" />
                  )}
                  <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors duration-150 ${isActive ? 'text-primario' : ''}`} />
                  <span className={`ml-[10px] text-[12px] font-bold leading-[15px] whitespace-nowrap transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
                    {item.name}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto mb-4 mx-[10px] flex flex-col gap-2">
          {/* Profile card */}
          <div className="rounded-lg bg-[#111111] p-[5px] flex items-center justify-between whitespace-nowrap overflow-hidden">
            <div className="flex items-center gap-[6px]">
              <div className="w-[31px] h-[31px] bg-primario rounded-full flex items-center justify-center flex-shrink-0 ml-[4px]">
                <span className="text-[11px] font-bold text-white">{getInitials(profile.username)}</span>
              </div>
              <div className={`flex flex-col transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
                <span className="text-[12px] font-bold leading-[15px] text-white capitalize">{profile.username || 'Admin'}</span>
                <span className="text-[10px] font-medium leading-[14px] text-[#9E9E9E] truncate max-w-[130px]">{profile.email}</span>
              </div>
            </div>
          </div>

          {/* Opciones button */}
          <button
            onClick={() => setShowOpciones(true)}
            className={`flex items-center w-full px-[16px] h-[36px] rounded-lg transition-all duration-150 overflow-hidden
              text-[#9E9E9E] hover:bg-[#1a1a1a] hover:text-[#e0e0e0]`}
            title={!isDrawerOpen ? 'Opciones' : undefined}
          >
            <Settings2 className="w-4 h-4 flex-shrink-0" />
            <span className={`ml-[10px] text-[12px] font-bold leading-[15px] whitespace-nowrap transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
              Opciones
            </span>
          </button>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            className={`flex items-center w-full px-[16px] h-[36px] rounded-lg transition-all duration-150 overflow-hidden
              text-[#9E9E9E] hover:bg-negado/15 hover:text-negado`}
            title={!isDrawerOpen ? 'Cerrar sesión' : undefined}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span className={`ml-[10px] text-[12px] font-bold leading-[15px] whitespace-nowrap transition-opacity duration-300 ${isDrawerOpen ? 'opacity-100' : 'opacity-0'}`}>
              Cerrar sesión
            </span>
          </button>
        </div>
      </aside>

      <OpcionesIAModal isOpen={showOpciones} onClose={() => setShowOpciones(false)} />

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="flex h-[60px] flex-shrink-0 items-center justify-between px-4 bg-blanco shadow-sm border-b border-gris10 z-10">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onDrawerToggle(!isDrawerOpen)}
              className="rounded-lg p-2 text-gris50 hover:bg-gris10 hover:text-secundario transition-all duration-150 active:scale-95"
              aria-label={isDrawerOpen ? "Cerrar menú" : "Abrir menú"}
            >
              <PanelRight className="w-5 h-5" />
            </button>

            <div className="w-0.5 h-6 bg-gris30"></div>

            <div className="flex items-center space-x-2">
              <span className="font-semibold text-gris50">Programador académico</span>
              <ChevronRight className="w-4 h-4 text-gris50" />
              <span className="font-medium text-secundario">
                {(() => {
                  const pathname = location.pathname;
                  const pathParts = pathname.replace(/^\/|\/$/g, '').split('/');
                  const routePart = pathParts[pathParts.length - 1] || 'dashboard';
                  return routePart
                    .split('-')
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(' ');
                })()}
              </span>
            </div>
          </div>

          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-secundario text-blanco">
            semestre 2026-2
          </span>
        </header>

        <div className="flex-1 overflow-auto bg-[#F9FAFB]">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Sidebar;
