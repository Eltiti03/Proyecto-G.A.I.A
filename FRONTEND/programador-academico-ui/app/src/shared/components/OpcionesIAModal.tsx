import React, { useEffect, useState } from 'react';
import { X, RotateCcw, Sparkles } from 'lucide-react';
import { ConfigIA, ConfigIaRepository } from '../../infrastructure/repositories/configIa.repository';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function OpcionesIAModal({ isOpen, onClose }: Props) {
  const [config, setConfig] = useState<ConfigIA | null>(null);
  const [promptBase, setPromptBase] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    setOkMsg(null);
    ConfigIaRepository.get()
      .then(c => { setConfig(c); setPromptBase(c.prompt_base); })
      .catch(e => setError(e.response?.data?.detail || e.message))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const guardar = async () => {
    if (!promptBase.trim()) { setError('El prompt base no puede estar vacío.'); return; }
    setSaving(true); setError(null); setOkMsg(null);
    try {
      const actualizado = await ConfigIaRepository.update({ prompt_base: promptBase.trim() });
      setConfig(actualizado);
      setOkMsg('Guardado. La IA usará esta configuración al generar.');
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  };

  const restablecer = async () => {
    setSaving(true); setError(null); setOkMsg(null);
    try {
      const def = await ConfigIaRepository.restablecer();
      setConfig(def); setPromptBase(def.prompt_base);
      setOkMsg('Restablecido al valor por defecto.');
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="relative flex flex-col bg-white rounded-2xl shadow-2xl animate-scale-in w-full max-w-[680px] max-h-[88vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-7 pt-6 pb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primario" />
            <h2 className="text-xl font-extrabold text-secundario">Opciones de la IA</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gris30 hover:bg-gris10 hover:text-secundario transition"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-7 mt-2 h-px bg-gris10" />

        <div className="px-7 py-5 flex flex-col gap-5 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-gris10 border-t-secundario" />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-extrabold text-secundario">Prompt base de la IA</label>
                <p className="text-xs font-medium text-gris50">
                  La IA lee esto SIEMPRE antes de armar el horario. Editalo a gusto; con “Restablecer” vuelve al valor original.
                </p>
                <textarea
                  value={promptBase}
                  onChange={e => setPromptBase(e.target.value)}
                  rows={12}
                  className="w-full rounded-xl border-2 border-gris10 px-4 py-3 text-sm font-medium text-secundario outline-none focus:border-primario resize-y font-mono leading-relaxed"
                />
              </div>

              {error && <p className="text-sm font-semibold text-negado">{error}</p>}
              {okMsg && <p className="text-sm font-semibold text-aceptado">{okMsg}</p>}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-7 pb-6 pt-2 border-t border-gris10">
          <button
            onClick={restablecer}
            disabled={saving || loading}
            className="flex items-center gap-2 h-[42px] rounded-xl border-2 border-gris10 px-4 text-sm font-semibold text-gris50 hover:bg-gris10/40 transition disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            Restablecer
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              disabled={saving}
              className="h-[42px] min-w-[110px] rounded-xl border-2 border-gris10 px-5 text-sm font-semibold text-secundario hover:bg-gris10 transition disabled:opacity-40"
            >
              Cerrar
            </button>
            <button
              onClick={guardar}
              disabled={saving || loading}
              className="h-[42px] min-w-[150px] rounded-xl bg-primario px-5 text-sm font-semibold text-white hover:brightness-110 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving && <div className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
