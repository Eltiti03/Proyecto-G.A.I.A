import React, { useEffect, useState } from 'react';
import { ListChecks, Trash2, Plus, Pencil, Check, Shield, MessageCircle, Loader2, Sparkles } from 'lucide-react';
import { Restriccion, Interpretacion, RestriccionRepository } from '../../../infrastructure/repositories/restriccion.repository';

export function RestriccionesPanel() {
  const [restricciones, setRestricciones] = useState<Restriccion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nueva, setNueva] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [readback, setReadback] = useState<Interpretacion | null>(null);
  const [textoPendiente, setTextoPendiente] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editTexto, setEditTexto] = useState('');
  const [fase, setFase] = useState<'idle' | 'interpretando' | 'guardando'>('idle');
  const [flashLast, setFlashLast] = useState(false);

  useEffect(() => {
    if (!flashLast) return;
    const t = setTimeout(() => setFlashLast(false), 2600);
    return () => clearTimeout(t);
  }, [flashLast]);

  const fetch_ = async () => {
    try {
      setError(null);
      setRestricciones(await RestriccionRepository.getAll());
    } catch (e: any) {
      setError(e.message || 'Error cargando restricciones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetch_(); }, []);

  useEffect(() => {
    if (confirmId === null) return;
    const t = setTimeout(() => setConfirmId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmId]);

  const guardar = async (texto: string, interp: Interpretacion) => {
    setSaving(true);
    setFase('guardando');
    try {
      await RestriccionRepository.create(texto, {
        forma: interp.forma ? JSON.stringify(interp.forma) : null,
        resumen: interp.resumen,
      });
      setNueva('');
      setReadback(null);
      setTextoPendiente('');
      await fetch_();
      setFlashLast(true);
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
      setFase('idle');
    }
  };

  const handleAdd = async () => {
    const texto = nueva.trim();
    if (!texto || saving) return;
    setSaving(true);
    setFase('interpretando');
    try {
      const interp = await RestriccionRepository.interpretar(texto);
      const ambigua = interp.forma === null;
      const hayConflicto = interp.conflictos.length > 0;
      // Sin tedio: si se entendió claro y sin conflicto, guarda directo.
      if (!ambigua && !hayConflicto) {
        await guardar(texto, interp);
      } else {
        // Mostrar read-back para confirmar (ambigua o con conflicto).
        setTextoPendiente(texto);
        setReadback(interp);
      }
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
      setFase('idle');
    }
  };

  const handleToggle = async (r: Restriccion) => {
    await RestriccionRepository.update(r.id, { esta_activo: !r.esta_activo });
    await fetch_();
  };

  const handleDelete = async (id: number) => {
    if (confirmId !== id) { setConfirmId(id); return; }
    setConfirmId(null);
    await RestriccionRepository.delete(id);
    await fetch_();
  };

  const startEdit = (r: Restriccion) => {
    setEditId(r.id);
    setEditTexto(r.texto);
  };

  const saveEdit = async () => {
    const texto = editTexto.trim();
    if (!texto || editId === null) { setEditId(null); return; }
    setSaving(true);
    try {
      await RestriccionRepository.update(editId, { texto });
      setEditId(null);
      await fetch_();
    } catch (e: any) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-gris10 bg-white p-4 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <ListChecks className="h-5 w-5 text-primario" />
        <div>
          <h2 className="text-base font-extrabold text-secundario">Restricciones de la IA</h2>
          <p className="text-xs font-medium text-gris50">🛡️ Dura = se valida tras generar · 💬 Guía = la IA la intenta. Añade, edita o desactiva.</p>
        </div>
      </div>

      {error && <p className="text-sm font-semibold text-negado">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-6">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gris10 border-t-secundario" />
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {restricciones.map((r, idx) => (
            <li key={r.id} className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 transition-all duration-300 ${flashLast && idx === restricciones.length - 1 ? 'border-primario ring-2 ring-primario/50 bg-primario/5' : 'border-gris10'}`}>
              <button
                type="button"
                role="switch"
                aria-checked={r.esta_activo}
                onClick={() => handleToggle(r)}
                className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors ${r.esta_activo ? 'bg-primario' : 'bg-gris30'}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${r.esta_activo ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
              {editId === r.id ? (
                <>
                  <input
                    autoFocus
                    value={editTexto}
                    onChange={e => setEditTexto(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditId(null); }}
                    className="flex-1 rounded-lg border-2 border-primario px-2 py-1 text-sm font-medium outline-none"
                  />
                  <button onClick={saveEdit} disabled={saving} className="rounded-lg p-1.5 text-aceptado hover:bg-aceptado/10 transition-colors disabled:opacity-40" title="Guardar">
                    <Check className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <span
                    className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold flex-shrink-0 ${r.es_dura ? 'bg-primario/10 text-primario' : 'bg-gris10 text-gris50'}`}
                    title={r.es_dura ? 'Regla validada: se verifica tras generar' : 'Guía: la IA la intenta cumplir'}
                  >
                    {r.es_dura ? <Shield className="h-3 w-3" /> : <MessageCircle className="h-3 w-3" />}
                    {r.es_dura ? 'Dura' : 'Guía'}
                  </span>
                  <span className={`flex-1 text-sm font-medium ${r.esta_activo ? 'text-secundario' : 'text-gris30 line-through'}`}>
                    {r.resumen || r.texto}
                  </span>
                  <button onClick={() => startEdit(r)} className="rounded-lg p-1.5 text-gris30 hover:bg-primario/10 hover:text-primario transition-colors" title="Editar">
                    <Pencil className="h-4 w-4" />
                  </button>
                  {confirmId === r.id ? (
                    <button onClick={() => handleDelete(r.id)} className="text-xs font-bold text-negado hover:underline whitespace-nowrap">
                      ¿Eliminar?
                    </button>
                  ) : (
                    <button onClick={() => handleDelete(r.id)} className="rounded-lg p-1.5 text-gris30 hover:bg-negado/10 hover:text-negado transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
          {restricciones.length === 0 && (
            <li className="py-4 text-center text-sm font-medium text-gris30">Sin restricciones — la IA solo respetará las reglas físicas.</li>
          )}
        </ul>
      )}

      {readback && (
        <div className="rounded-xl border-2 border-primario/40 bg-primario/5 p-3 flex flex-col gap-2">
          <p className="text-sm font-semibold text-secundario">
            {readback.forma ? 'Entendí esto:' : 'No pude estructurarla. Se aplicará como guía blanda:'}
          </p>
          <p className="text-sm font-medium text-secundario">“{readback.resumen}”</p>
          {readback.conflictos.length > 0 && (
            <ul className="flex flex-col gap-1">
              {readback.conflictos.map((c, i) => (
                <li key={i} className="text-xs font-semibold text-negado">⚠ {c.restriccion}: {c.motivo}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => guardar(textoPendiente, readback)}
              disabled={saving}
              className="rounded-lg bg-primario px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40 hover:opacity-90 transition"
            >
              Guardar igual
            </button>
            <button
              onClick={() => { setReadback(null); setTextoPendiente(''); }}
              className="rounded-lg border-2 border-gris10 px-3 py-1.5 text-sm font-semibold text-gris50 hover:bg-gris10/40 transition"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {fase === 'interpretando' && (
        <div className="flex items-center gap-2 rounded-xl border border-primario/30 bg-primario/5 px-4 py-2.5 animate-fade-in">
          <Sparkles className="h-4 w-4 flex-shrink-0 animate-pulse text-primario" />
          <span className="text-sm font-semibold text-secundario">Interpretando tu restricción…</span>
          <span className="ml-1 flex gap-1">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primario [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primario [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primario" />
          </span>
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={nueva}
          onChange={e => setNueva(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
          disabled={saving}
          placeholder="Nueva restricción, ej: No poner clases los viernes después de las 4 PM"
          className="flex-1 rounded-lg border-2 border-gris10 px-4 py-2 text-sm font-medium outline-none focus:border-primario disabled:bg-gris10/40"
        />
        <button
          onClick={handleAdd}
          disabled={!nueva.trim() || saving}
          className="flex items-center gap-1.5 rounded-lg bg-primario px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:opacity-90 transition"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {fase === 'interpretando' ? 'Interpretando…' : fase === 'guardando' ? 'Guardando…' : 'Añadir'}
        </button>
      </div>
    </div>
  );
}
