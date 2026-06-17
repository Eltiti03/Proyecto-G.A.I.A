import React, { useState } from 'react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import unilibreLogo from '../../assets/images/unilibre-logo.png';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [showPass, setShowPass] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      await login(username.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setLoginError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F9FAFB]">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-[440px] flex-col items-center justify-center bg-secundario px-12 py-16 flex-shrink-0">
        <div className="flex flex-col items-center gap-8 text-center">
          <div className="w-24 h-24 rounded-2xl bg-white flex items-center justify-center shadow-xl overflow-hidden">
            <img src={unilibreLogo} alt="Unilibre" className="w-full h-full object-contain p-2" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white leading-tight">Programador Académico</h1>
            <p className="mt-2 text-sm font-medium text-white/60">Facultad de Ingeniería</p>
            <p className="text-sm font-medium text-white/60">Universidad Libre · Barranquilla</p>
          </div>
          <div className="w-full border-t border-white/10 pt-8 flex flex-col gap-3">
            {['Gestión de docentes y asignaturas', 'Generación de horarios con IA', 'Exportación de calendarios PDF'].map(f => (
              <div key={f} className="flex items-center gap-3 text-left">
                <div className="h-1.5 w-1.5 rounded-full bg-primario flex-shrink-0" />
                <span className="text-sm font-medium text-white/70">{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">

          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg bg-secundario flex items-center justify-center overflow-hidden">
              <img src={unilibreLogo} alt="Unilibre" className="w-full h-full object-contain p-1" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-secundario leading-none">Programador Académico</p>
              <p className="text-xs text-gris50 mt-0.5">Universidad Libre · Barranquilla</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-5 animate-fade-in">
            <div>
              <h2 className="text-2xl font-extrabold text-secundario">Bienvenido</h2>
              <p className="mt-1 text-sm font-medium text-gris50">Ingresa tus credenciales institucionales</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-secundario">Correo institucional</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="usuario@unilibre.edu.co"
                autoFocus
                required
                className="w-full rounded-xl border-2 border-gris10 bg-white px-4 py-3 text-sm font-medium text-secundario
                           placeholder:text-gris30 outline-none transition-all duration-150
                           hover:border-gris30 focus:border-primario focus:ring-4 focus:ring-primario/10"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-secundario">Contraseña</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full rounded-xl border-2 border-gris10 bg-white px-4 py-3 pr-12 text-sm font-medium text-secundario
                             placeholder:text-gris30 outline-none transition-all duration-150
                             hover:border-gris30 focus:border-primario focus:ring-4 focus:ring-primario/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-gris30 hover:text-gris50 transition-colors"
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="rounded-xl border border-negado/20 bg-negado/8 px-4 py-3 text-sm font-semibold text-negado animate-fade-in">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primario
                         text-sm font-bold text-white
                         transition-all duration-150
                         hover:brightness-110 hover:shadow-lg hover:shadow-primario/25 hover:-translate-y-px
                         active:scale-[0.98] active:shadow-none
                         disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none disabled:cursor-not-allowed"
            >
              {loginLoading
                ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                : <LogIn className="h-4 w-4" />
              }
              {loginLoading ? 'Iniciando sesión...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
