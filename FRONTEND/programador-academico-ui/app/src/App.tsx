import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './shared/contexts/AuthContext';
import { PrivateRoute } from './shared/components/PrivateRoute';
import ConnectivityTest from './shared/components/ConnectivityTest';
import LoginPage from './presentation/auth/LoginPage';
import DashboardPage from './presentation/dashboard/DashboardPage';
import MainLayout from './shared/components/MainLayout';
import ProfesoresPage from './presentation/profesores/ProfesoresPage';
import AsignaturasPage from './presentation/asignaturas/AsignaturasPage';
import CalendarioPage from './presentation/calendario/CalendarioPage';
import ProgramasPage from './presentation/programas/ProgramasPage';
import SalonesPage from './presentation/salones/SalonesPage';
import IaPage from './presentation/ia/IaPage';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes */}
          <Route element={<PrivateRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/academico" element={<AsignaturasPage />} />
              <Route path="/profesores" element={<ProfesoresPage />} />
              <Route path="/calendario" element={<CalendarioPage />} />
              <Route path="/programas" element={<ProgramasPage />} />
              <Route path="/salones" element={<SalonesPage />} />
              <Route path="/asistente-ia" element={<IaPage />} />
              <Route path="/connectivity-test" element={<ConnectivityTest />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
