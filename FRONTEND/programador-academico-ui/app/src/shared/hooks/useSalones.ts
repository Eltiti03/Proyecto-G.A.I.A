import { useEffect, useState } from 'react';
import { Salon } from '../../core/entities/salon.entity';
import { SalonRepository } from '../../infrastructure/repositories/salon.repository';

// Cache compartido + revalidación, mismo patrón que useProgramas.
let _cache: Salon[] | null = null;
let _inflight: Promise<Salon[]> | null = null;
const _subs = new Set<(s: Salon[]) => void>();

async function _load(force = false) {
  if (_inflight) return _inflight;
  if (_cache && !force) return _cache;
  _inflight = SalonRepository.getAll()
    .then(list => {
      _cache = list;
      _inflight = null;
      _subs.forEach(fn => fn(list));
      return list;
    })
    .catch(e => { _inflight = null; throw e; });
  return _inflight;
}

export function useSalones() {
  const [salones, setSalones] = useState<Salon[]>(_cache ?? []);

  useEffect(() => {
    const sub = (s: Salon[]) => setSalones(s);
    _subs.add(sub);
    _load(true).catch(() => {});
    return () => { _subs.delete(sub); };
  }, []);

  const refresh = () => _load(true);
  return { salones, refresh };
}
