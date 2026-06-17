import React, { useEffect, useRef, useState } from 'react';
import { MoreVertical, Pencil, Trash2, Eye } from 'lucide-react';

interface RowActionsMenuProps {
  onEdit: () => void;
  onDelete: () => void;
  onDetails?: () => void;
}

export function RowActionsMenu({ onEdit, onDelete, onDetails }: RowActionsMenuProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pos) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setPos(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [pos]);

  return (
    <>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setPos(pos ? null : { x: e.clientX, y: e.clientY });
        }}
        className="inline-flex items-center justify-center rounded-lg p-1.5 text-gris50 hover:bg-gris10 hover:text-secundario transition-colors"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {pos && (
        <div className="fixed inset-0 z-40" onMouseDown={(e) => { e.stopPropagation(); setPos(null); }} />
      )}
      {pos && (
        <div
          ref={menuRef}
          className="fixed z-50 rounded-xl border border-gris10 bg-white shadow-xl p-1 min-w-[150px]"
          style={{ top: pos.y, left: Math.max(8, pos.x - 150) }}
          onClick={(e) => e.stopPropagation()}
        >
          {onDetails && (
            <button
              onClick={() => { setPos(null); onDetails(); }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-secundario hover:bg-gris10 transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              Detalles
            </button>
          )}
          <button
            onClick={() => { setPos(null); onEdit(); }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-secundario hover:bg-gris10 transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar
          </button>
          <button
            onClick={() => { setPos(null); onDelete(); }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-negado hover:bg-negado/10 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar
          </button>
        </div>
      )}
    </>
  );
}
