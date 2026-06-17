import React, { useEffect, useState } from 'react';
import { Docente } from '../../../core/entities/profesor.entity';
import { RowActionsMenu } from '../../../shared/components/RowActionsMenu';
import { TablePagination } from '../../../shared/components/TablePagination';
import { useProgramas } from '../../../shared/hooks/useProgramas';

function hexToRgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

interface DocenteTableProps {
  docentes: Docente[];
  onEdit: (docente: Docente) => void;
  onDelete: (docente: Docente) => void;
  onDetails: (docente: Docente) => void;
  onSelect: (docente: Docente) => void;
  selectedId?: number;
}

const ROW_H = 73;

const getInitials = (name: string) => {
  if (!name) return 'SA';
  const parts = name.split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

export function DocenteTable({ docentes, onEdit, onDelete, onDetails, onSelect, selectedId }: DocenteTableProps) {
  const { label, color } = useProgramas();
  const PAGE_SIZE = 8;
  const [page, setPage] = useState(0);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(docentes.length / PAGE_SIZE) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [docentes.length, page]);

  const visibles = docentes.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="w-full flex-1 overflow-x-auto rounded-xl border border-gris10 bg-blanco">
      <table className="w-full min-w-[700px] text-left">
        <thead className="border-b border-gris10 bg-blanco">
          <tr>
            <th className="px-6 py-4 text-sm font-semibold text-gris50">Docente</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50">Correo</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Programa</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Horas/sem</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Programadas</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50">Observación</th>
            <th className="px-6 py-4 text-sm font-semibold text-gris50 text-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {visibles.length === 0 ? (
            <tr>
              <td colSpan={7} className="p-8 text-center text-sm font-medium text-gris30">
                No hay docentes registrados
              </td>
            </tr>
          ) : (
            visibles.map((d) => {
              const isSelected = selectedId === d.id;
              const esMixta = d.programa === 'mixto';
              const progColor = color(d.programa);
              return (
                <tr
                  key={d.id}
                  onClick={() => onSelect(d)}
                  style={{ height: ROW_H }}
                  className={`cursor-pointer border-b border-gris10 transition-colors last:border-0 hover:bg-gris10/30 ${isSelected ? 'bg-gris10/40' : ''}`}
                >
                  <td className="px-6 py-4 align-middle">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primario text-xs font-bold text-blanco">
                        {getInitials(d.nombre)}
                      </div>
                      <span className="text-sm font-bold text-secundario">{d.nombre}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 align-middle">
                    <span className="text-sm font-medium text-gris50">{d.correo}</span>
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
                        {label(d.programa)}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <span className="text-sm font-semibold text-secundario">
                      {d.horas_display}h
                    </span>
                    {d.limite_horas !== null && d.limite_horas !== undefined && (
                      <span className="block text-[10px] text-gris30">límite</span>
                    )}
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    {(() => {
                      const prog = d.horas_programadas ?? 0;
                      const total = d.horas_display ?? 0;
                      const completa = total > 0 && prog >= total;
                      return (
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${completa ? 'bg-aceptado/15 text-aceptado' : 'bg-gris10 text-gris50'}`}>
                          {prog}/{total}h
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 align-middle max-w-[200px]">
                    <span className="text-sm font-medium text-gris50 truncate block">{d.observacion || '—'}</span>
                  </td>
                  <td className="px-6 py-4 align-middle text-center">
                    <RowActionsMenu onEdit={() => onEdit(d)} onDelete={() => onDelete(d)} onDetails={() => onDetails(d)} />
                  </td>
                </tr>
              );
            })
          )}
          {visibles.length > 0 && Array.from({ length: PAGE_SIZE - visibles.length }).map((_, i) => (
            <tr key={`filler-${i}`} style={{ height: ROW_H }} className="border-b border-gris10 last:border-0" aria-hidden>
              <td colSpan={7} />
            </tr>
          ))}
        </tbody>
      </table>
      <TablePagination page={page} pageSize={PAGE_SIZE} total={docentes.length} onPageChange={setPage} />
    </div>
  );
}
