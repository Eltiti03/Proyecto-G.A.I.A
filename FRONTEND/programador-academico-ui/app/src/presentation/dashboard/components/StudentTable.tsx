import React, { useState, useEffect } from 'react';
import { Search, ChevronRight, ChevronDown } from 'lucide-react';
import api from '../../../infrastructure/api/api';

interface Student {
  id: string;
  nombre: string;
  apellido: string;
  correo: string;
  programa_id: number;
  semestre: string;
  codigo?: string;
  [key: string]: any;
}

export function StudentTable() {
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let alive = true;
    const fetchAlumnos = async () => {
      try {
        const response = await api.get('/alumnos/');
        const data = Array.isArray(response.data) ? response.data : 
                     Array.isArray(response.data.results) ? response.data.results : 
                     Array.isArray(response.data.data) ? response.data.data : [];
        if (alive) setStudents(data);
      } catch (err) {
        console.error("Error fetching students:", err);
      } finally {
        if (alive) setLoading(false);
      }
    };
    fetchAlumnos();
    return () => { alive = false; };
  }, []);

  const filteredStudents = students.filter(s => {
    const fullName = `${s.nombre || ''} ${s.apellido || ''}`.toLowerCase();
    const query = search.toLowerCase();
    return fullName.includes(query) || (s.correo && s.correo.toLowerCase().includes(query)) || (s.codigo && s.codigo.includes(query));
  });

  if (!loading && students.length === 0) {
    return null;
  }

  return (
    <div className="mt-6 flex w-full flex-col">
      <button 
        onClick={() => setExpanded(!expanded)}
        className="flex cursor-pointer items-center gap-2 self-start focus:outline-none mb-4"
      >
        <span className="text-sm font-bold text-[#616161]">Tabla de estudiantes</span>
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-[#616161]" />
        ) : (
          <ChevronRight className="h-4 w-4 text-[#616161]" />
        )}
      </button>

      {expanded && (
        <div className="flex w-full flex-col rounded-[8px] border border-[#E5E7EB] bg-[#FFFFFF] p-[32px_16px] gap-[10px]">
          
          {/* Search Header */}
          <div className="flex w-full items-center justify-between mb-4">
            <h2 className="text-[16px] font-extrabold text-[#000000] leading-[19px]">Lista de Alumnos</h2>
            
            <div className="relative w-[225px] h-[37px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616161]" />
              <input 
                type="text" 
                placeholder="Buscar..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-full w-full rounded-[8px] border-2 border-[#D9D9D9] py-2 pl-9 pr-4 text-[12px] font-bold text-[#616161] outline-none focus:border-[#B70000]"
              />
            </div>
          </div>
          
          {/* Table Content */}
          <div className="flex w-full flex-col overflow-x-auto rounded-lg border border-[#E5E7EB]">
            
            {/* Thead */}
            <div className="flex w-full bg-white border-b border-[#E5E7EB]">
              <div className="flex-1 p-[16px] text-center text-[16px] font-medium text-[#616161]">Codigo</div>
              <div className="flex-[2] p-[16px] text-center text-[16px] font-medium text-[#616161]">Nombre y Apellido</div>
              <div className="flex-[2] p-[16px] text-center text-[16px] font-medium text-[#616161]">Correo</div>
              <div className="flex-1 p-[16px] text-center text-[16px] font-medium text-[#616161]">Programa</div>
              <div className="flex-1 p-[16px] text-center text-[16px] font-medium text-[#616161]">Semestre</div>
            </div>

            {/* Tbody */}
            <div className="flex max-h-[380px] w-full flex-col overflow-y-auto bg-white">
              {loading ? (
                <div className="p-8 text-center text-sm font-medium text-[#616161]">Cargando estudiantes...</div>
              ) : filteredStudents.length > 0 ? (
                filteredStudents.map((s, idx) => (
                  <div 
                    key={s.id || idx}
                    className="flex w-full items-center border-t border-[#E5E7EB] hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex-1 p-[16px] text-center text-[14px] text-[#000000]">
                      {s.codigo || s.id || '---'}
                    </div>
                    <div className="flex-[2] p-[16px] text-center text-[14px] text-[#000000]">
                      {s.nombre} {s.apellido}
                    </div>
                    <div className="flex-[2] p-[16px] text-center text-[14px] text-[#000000]">
                      {s.correo || '---'}
                    </div>
                    <div className="flex-1 flex justify-center p-[16px]">
                      {s.programa_id === 1 ? (
                        <span className="rounded-[16px] bg-[rgba(183,0,0,0.2)] px-[10px] py-[2px] text-[12px] font-bold text-[#B70000]">1</span>
                      ) : s.programa_id === 2 ? (
                        <span className="rounded-[16px] bg-[rgba(255,193,7,0.2)] px-[10px] py-[2px] text-[12px] font-bold text-[#FFC107]">2</span>
                      ) : (
                        <span className="text-[14px] text-[#000000]">{s.programa_id || '---'}</span>
                      )}
                    </div>
                    <div className="flex-1 p-[16px] text-center text-[14px] text-[#000000]">
                      {s.semestre || '---'}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-sm font-medium text-[#616161]">No hay estudiantes registrados.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
