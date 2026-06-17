import React, { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { Asignatura } from '../../../core/entities/asignatura.entity';
import { RowActionsMenu } from '../../../shared/components/RowActionsMenu';
import { TablePagination } from '../../../shared/components/TablePagination';
import { useProgramas } from '../../../shared/hooks/useProgramas';

function hexToRgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

interface AsignaturaTableProps {
  asignaturas: Asignatura[];
  onEdit: (asignatura: Asignatura) => void;
  onDelete: (asignatura: Asignatura) => void;
  onDetails: (asignatura: Asignatura) => void;
  onSelect: (asignatura: Asignatura) => void;
  selectedId?: number;
}

const ROW_H = 65;

export function AsignaturaTable({ asignaturas, onEdit, onDelete, onDetails, onSelect, selectedId }: AsignaturaTableProps) {
  const { label, color } = useProgramas();
  const sorted = [...asignaturas].sort((a, b) =>
    a.nivel !== b.nivel ? a.nivel - b.nivel : a.nombre.localeCompare(b.nombre, 'es')
  );

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(0);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(sorted.length / PAGE_SIZE) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [sorted.length, page]);

  const visibles = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="w-full flex-1 overflow-x-auto rounded-xl border border-gris10 bg-blanco">
      <table className="w-full min-w-[800px] text-left">
        <thead className="border-b border-gris10 bg-blanco">
          <tr>
            <th className="px-6 py-4 text-sm font-semibold text-gris50">Materia</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Semestre</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Programa</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Grupo</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Créditos</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Horas/sem</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Programadas</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50">Docente asignado</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {visibles.length === 0 ? (
            <tr>
              <td colSpan={9} className="p-8 text-center text-sm font-medium text-gris30">
                No hay asignaturas registradas
              </td>
            </tr>
          ) : (
            visibles.map((a) => {
              const isSelected = selectedId === a.id;
              const esMixta = a.programa === 'mixto';
              const progColor = color(a.programa);
              return (
                <tr
                  key={a.id}
                  onClick={() => onSelect(a)}
                  style={{ height: ROW_H }}
                  className={`cursor-pointer border-b border-gris10 transition-colors last:border-0 hover:bg-gris10/30 ${isSelected ? 'bg-gris10/40' : ''}`}
                >
                  <td className="px-6 py-4 align-middle">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-secundario">{a.nombre}</span>
                      {a.compartida_con_id && (
                        <span
                          title={`Vinculada con: ${a.compartida_con_nombre ?? `#${a.compartida_con_id}`}`}
                          className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700 flex-shrink-0"
                        >
                          <Link2 className="h-3 w-3" />
                          Vinculada
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <span className="text-sm font-semibold text-secundario">{a.nivel}</span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    {esMixta ? (
                      <span className="inline-flex rounded-full px-3 py-1 text-xs font-bold bg-purple-100 text-purple-700">
                        Mixto
                      </span>
                    ) : (
                      <span
                        className="inline-flex rounded-full px-3 py-1 text-xs font-bold"
                        style={{ backgroundColor: hexToRgba(progColor, 0.15), color: progColor }}
                      >
                        {label(a.programa)}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <span className="inline-flex rounded-full bg-gris10 px-3 py-1 text-xs font-bold text-gris50">
                      {a.grupo}
                    </span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <span className="text-sm font-semibold text-secundario">{a.creditos}</span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <span className="text-sm font-semibold text-secundario">{a.horas}h</span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    {(() => {
                      const prog = a.horas_programadas ?? 0;
                      const total = a.horas;
                      const completa = prog >= total;
                      return (
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${completa ? 'bg-aceptado/15 text-aceptado' : 'bg-gris10 text-gris50'}`}>
                          {prog}/{total}h
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 align-middle">
                    <span className="text-sm text-gris50">
                      {a.docente_nombre ?? <span className="text-gris30 italic">Sin asignar</span>}
                    </span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <RowActionsMenu onEdit={() => onEdit(a)} onDelete={() => onDelete(a)} onDetails={() => onDetails(a)} />
                  </td>
                </tr>
              );
            })
          )}
          {visibles.length > 0 && Array.from({ length: PAGE_SIZE - visibles.length }).map((_, i) => (
            <tr key={`filler-${i}`} style={{ height: ROW_H }} className="border-b border-gris10 last:border-0" aria-hidden>
              <td colSpan={9} />
            </tr>
          ))}
        </tbody>
      </table>
      <TablePagination page={page} pageSize={PAGE_SIZE} total={sorted.length} onPageChange={setPage} />
    </div>
  );
}
