import { useEffect, useState } from 'react';
import { Programa } from '../../core/entities/programa.entity';
import { ProgramaRepository } from '../../infrastructure/repositories/programa.repository';

// Misma paleta que el backend. Si un programa aún no cargó (o no tiene fila),
// se le asigna un color determinista por su codigo en vez de gris (no parece inhabilitado).
const PALETA = [
  '#3B82F6', '#EC4899', '#10B981', '#F59E0B', '#8B5CF6',
  '#EF4444', '#14B8A6', '#F97316', '#6366F1', '#84CC16',
];

function colorPorCodigo(codigo: string): string {
  let h = 0;
  for (let i = 0; i < codigo.length; i++) h = (h + codigo.charCodeAt(i)) % PALETA.length;
  return PALETA[h];
}

let _cache: Programa[] | null = null;
let _inflight: Promise<Programa[]> | null = null;
const _subs = new Set<(p: Programa[]) => void>();

async function _load(force = false) {
  if (_inflight) return _inflight;
  if (_cache && !force) return _cache;
  _inflight = ProgramaRepository.getAll()
    .then(list => {
      _cache = list;
      _inflight = null;
      _subs.forEach(fn => fn(list));
      return list;
    })
    .catch(e => { _inflight = null; throw e; });
  return _inflight;
}

export function useProgramas() {
  const [programas, setProgramas] = useState<Programa[]>(_cache ?? []);

  useEffect(() => {
    const sub = (p: Programa[]) => setProgramas(p);
    _subs.add(sub);
    _load(true).catch(() => {});   // revalida al montar (stale-while-revalidate, deduped)
    return () => { _subs.delete(sub); };
  }, []);

  const byCodigo = (codigo: string) => programas.find(p => p.codigo === codigo);
  const color = (codigo: string) => byCodigo(codigo)?.color ?? colorPorCodigo(codigo);
  const label = (codigo: string) => byCodigo(codigo)?.nombre ?? codigo;
  const refresh = () => _load(true);

  return { programas, byCodigo, color, label, refresh };
}
