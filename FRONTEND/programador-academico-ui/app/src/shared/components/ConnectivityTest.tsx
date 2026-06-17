import React, { useEffect, useState } from 'react';
import api from '../../infrastructure/api/api';

const ConnectivityTest: React.FC = () => {
  const [status, setStatus] = useState<'checking' | 'success' | 'error'>('checking');
  const [message, setMessage] = useState<string>('');

  useEffect(() => {
    let alive = true;

    const checkConnection = async () => {
      try {
        // Hacemos una prueba rápida al endpoint raíz o a la documentación
        await api.get('/docs');
        if (alive) {
          setStatus('success');
          setMessage('Conexión con la base de datos y backend exitosa (Puerto 8001)');
        }
      } catch (error: any) {
        if (alive) {
          setStatus('error');
          setMessage(error.message || 'Error al conectar con el backend en el puerto 8001');
        }
      }
    };
    checkConnection();

    return () => { alive = false; };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-blanco text-secundario">
      <div className="text-center p-8 bg-white border border-gris10 rounded-lg shadow-md max-w-md w-full">
        <h1 className="text-title font-bold text-primario mb-4">Prueba de Conectividad</h1>

        {status === 'checking' && (
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 border-4 border-dorado border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gris30">Verificando conexión con el servidor y la base de datos...</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center">
            <div className="text-aceptado mb-4">
              <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            </div>
            <p className="text-aceptado font-semibold">{message}</p>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center">
            <div className="text-negado mb-4">
              <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </div>
            <p className="text-negado font-semibold mb-2">{message}</p>
            <p className="text-sm text-gris50">Asegúrate de que el servidor FastAPI y la base de datos estén corriendo correctamente.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConnectivityTest;