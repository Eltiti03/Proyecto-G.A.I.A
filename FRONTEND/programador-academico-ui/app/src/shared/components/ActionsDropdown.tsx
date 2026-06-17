import React, { useState, useRef, useEffect } from 'react';
import { MoreHorizontal, Edit, Trash2 } from 'lucide-react';

interface ActionsDropdownProps {
  onEdit: () => void;
  onDelete: () => void;
}

export function ActionsDropdown({ onEdit, onDelete }: ActionsDropdownProps) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 6, left: rect.right - 152 });
    }
  }, [open]);

  const toggle = (e: React.MouseEvent) => { e.stopPropagation(); setOpen(v => !v); };
  const handleEdit = (e: React.MouseEvent) => { e.stopPropagation(); setOpen(false); onEdit(); };
  const handleDelete = (e: React.MouseEvent) => { e.stopPropagation(); setOpen(false); onDelete(); };

  return (
    <>
      <button
        ref={btnRef}
        onClick={toggle}
        className={`rounded-lg p-1.5 transition-all duration-150
          ${open ? 'bg-gris10 text-secundario' : 'text-gris30 hover:bg-gris10 hover:text-secundario'}`}
        aria-label="Acciones"
        aria-expanded={open}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={(e) => { e.stopPropagation(); setOpen(false); }}
          />
          <div
            className="fixed z-50 w-38 overflow-hidden rounded-xl bg-white shadow-xl border border-gris10 animate-slide-up"
            style={{ top: pos.top, left: pos.left, width: 152 }}
          >
            <div className="p-1">
              <button
                onClick={handleEdit}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5
                           text-sm font-semibold text-secundario
                           transition-all duration-150 hover:bg-gris10"
              >
                <Edit className="h-3.5 w-3.5 text-gris50" />
                Editar
              </button>
              <div className="my-1 mx-2 h-px bg-gris10" />
              <button
                onClick={handleDelete}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5
                           text-sm font-semibold text-negado
                           transition-all duration-150 hover:bg-negado/8"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
