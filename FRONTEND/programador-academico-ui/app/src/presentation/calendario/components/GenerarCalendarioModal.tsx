import React, { useState, useEffect } from 'react';
import { BaseModal } from '../../../shared/components/BaseModal';
import { Zap, AlertTriangle } from 'lucide-react';

interface GenerarCalendarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerar: (restriccion: string) => Promise<void>;
  onGenerarTodo: (restriccion: string) => Promise<void>;
  programaLabel: string;
  nivel: number;
}

export function GenerarCalendarioModal({
  isOpen, onClose, onGenerar, onGenerarTodo, programaLabel, nivel,
}: GenerarCalendarioModalProps) {
  const [restriccion, setRestriccion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [todoMode, setTodoMode] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRestriccion('');
      setError(null);
      setLoading(false);
      setTodoMode(false);
    }
  }, [isOpen]);

  const handleGenerar = async () => {
    setError(null);
    setLoading(true);
    try {
      if (todoMode) {
        await onGenerarTodo(restriccion.trim());
      } else {
        await onGenerar(restriccion.trim());
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Error al generar calendario');
    } finally {
      setLoading(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      noBlur
      onSave={handleGenerar}
      title="Generar calendario automático"
      cancelText="Cancelar"
      saveText="Generar"
      saving={loading}
    >
      {/* Mode toggle */}
      <div className="flex rounded-xl border border-gris10 bg-gris10/50 p-1 gap-1">
        <button
          type="button"
          onClick={() => setTodoMode(false)}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150
            ${!todoMode
              ? 'bg-white text-secundario shadow-sm'
              : 'text-gris50 hover:text-secundario'
            }`}
        >
          Solo este semestre
        </button>
        <button
          type="button"
          onClick={() => setTodoMode(true)}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150
            ${todoMode
              ? 'bg-white text-secundario shadow-sm'
              : 'text-gris50 hover:text-secundario'
            }`}
        >
          Todos los semestres y programas
        </button>
      </div>

      {/* Info card */}
      {todoMode ? (
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4">
          <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Generación completa</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Se generarán calendarios para todos los semestres y programas activos. Las programaciones existentes serán reemplazadas. Este proceso puede tardar varios minutos.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl bg-secundario/5 border border-secundario/10 p-4">
          <Zap className="h-5 w-5 text-secundario mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-secundario">{programaLabel} — Semestre {nivel}</p>
            <p className="text-xs text-gris50 mt-0.5">
              Se reemplazarán todas las programaciones actuales de este semestre con un horario generado por IA.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-secundario">
          Restricción adicional <span className="text-gris50 font-normal">(opcional)</span>
        </label>
        <textarea
          value={restriccion}
          onChange={(e) => setRestriccion(e.target.value)}
          placeholder="Ej: No programar nada los viernes después de las 15:00. Priorizar bloques de mañana..."
          rows={4}
          className="w-full rounded-lg border-2 border-[#D9D9D9] bg-white px-3 py-2 text-xs font-medium text-secundario outline-none focus:border-primario resize-none placeholder:text-gris30"
        />
       
      </div>

      {error && (
        <p className="text-xs font-semibold text-negado">{error}</p>
      )}
    </BaseModal>
  );
}
