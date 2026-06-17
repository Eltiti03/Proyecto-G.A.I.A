import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Plus, Move } from 'lucide-react';
import { Programacion, DIAS_SEMANA, HORAS_VALIDAS, DiaSemana, HoraValida } from '../../../core/entities/programacion.entity';

export interface MovimientoBloque {
  id: number;
  dia_semana: string;
  hora_inicio: string;
  hora_fin: string;
}

interface CalendarGridProps {
  programaciones: Programacion[];
  onSlotSelect: (dia: DiaSemana, horaInicio: HoraValida, horaFin: HoraValida) => void;
  onCardClick: (prog: Programacion, e: React.MouseEvent) => void;
  readOnly?: boolean;
  /** Reubicar un bloque (con posible empuje). null = se intentó soltar pero no cabe. */
  onMove?: (movimientos: MovimientoBloque[] | null) => void;
  /** Resolvedor de color por código de programa (de useProgramas). Si no se pasa, fallback BLUE/PINK. */
  programaColor?: (codigo: string) => string;
}

const BLUE  = { bg: 'rgba(59,130,246,0.12)',  border: '#3B82F6', text: '#1d4ed8' };
const PINK  = { bg: 'rgba(236,72,153,0.12)',  border: '#EC4899', text: '#be185d' };
const MIXED = {
  bg: 'linear-gradient(135deg, rgba(236,72,153,0.15) 0%, rgba(59,130,246,0.15) 100%)',
  border: '#A855F7',
  text: '#7e22ce',
};

function hexToRgba(hex: string, a: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function getCardStyle(
  programa: string,
  compartida?: number | null,
  colorFn?: (codigo: string) => string,
) {
  if (compartida || programa === 'mixto') return MIXED;   // mixtas siempre moradas
  if (colorFn) {
    const c = colorFn(programa);
    return { bg: hexToRgba(c, 0.12), border: c, text: c };
  }
  // Fallback (sin resolvedor): comportamiento original BLUE/PINK.
  if (programa === 'sistemas')   return BLUE;
  if (programa === 'industrial') return PINK;
  return MIXED;
}

const CELL_HEIGHT = 64;
const ROWS = HORAS_VALIDAS.length - 1;   // nº de filas-hora seleccionables

function fmtHour(h: string) {
  const [hh, mm] = h.split(':');
  return `${parseInt(hh)}:${mm}`;
}

function hourRangeLabel(idx: number): string {
  const start = fmtHour(HORAS_VALIDAS[idx]);
  const nextIdx = idx + 1;
  if (nextIdx < HORAS_VALIDAS.length) {
    return `${start} - ${fmtHour(HORAS_VALIDAS[nextIdx])}`;
  }
  return start;
}

function hourToIndex(hour: string): number {
  const idx = HORAS_VALIDAS.indexOf(hour as HoraValida);
  return idx >= 0 ? idx : 0;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

type DragState = { dia: DiaSemana; startIdx: number; endIdx: number };

interface BlockInfo {
  id: number;                 // id de la fila representante (inicio)
  members: Programacion[];    // todas las filas de 1h del bloque, ordenadas
  dia: DiaSemana;
  startIdx: number;
  span: number;
  rep: Programacion;
}

type PreviewType = 'ok' | 'push' | 'bad';

export function CalendarGrid({ programaciones, onSlotSelect, onCardClick, readOnly, onMove, programaColor }: CalendarGridProps) {
  // ── slot-create drag (igual que antes) ──────────────────────────────────────
  const [dragState, setDragState] = useState<DragState | null>(null);
  const isDragging = useRef(false);
  const dragStateRef = useRef<DragState | null>(null);

  // ── mover bloque ────────────────────────────────────────────────────────────
  const canMove = !!onMove;
  const cardPressRef = useRef<{ block: BlockInfo; x: number; y: number } | null>(null);
  const movingRef = useRef<BlockInfo | null>(null);
  const movedRef = useRef(false);
  const hoverCellRef = useRef<{ dia: DiaSemana; idx: number } | null>(null);
  const finalizeRef = useRef<() => void>(() => {});
  const [moving, setMoving] = useState<BlockInfo | null>(null);
  const [hoverCell, setHoverCell] = useState<{ dia: DiaSemana; idx: number } | null>(null);

  // ── construir bloques (filas consecutivas fusionadas) ────────────────────────
  const occupationMap = new Map<string, { block: BlockInfo; isStart: boolean }>();
  const cellToBlock = new Map<string, BlockInfo>();

  const groups = new Map<string, Programacion[]>();
  programaciones.filter(p => p.dia_semana && p.hora_inicio).forEach(p => {
    const key = `${p.dia_semana}||${p.asignatura.id}||${p.docente?.id ?? 'null'}`;
    const arr = groups.get(key) ?? [];
    arr.push(p);
    groups.set(key, arr);
  });

  groups.forEach(progs => {
    const sorted = [...progs].sort((a, b) => hourToIndex(a.hora_inicio!) - hourToIndex(b.hora_inicio!));
    let i = 0;
    while (i < sorted.length) {
      let j = i + 1;
      while (
        j < sorted.length &&
        hourToIndex(sorted[j].hora_inicio!) === hourToIndex(sorted[j - 1].hora_inicio!) + 1
      ) {
        j++;
      }
      const rep = sorted[i];
      const members = sorted.slice(i, j);
      const startIdx = hourToIndex(rep.hora_inicio!);
      const span = j - i;
      const block: BlockInfo = { id: rep.id, members, dia: rep.dia_semana as DiaSemana, startIdx, span, rep };
      for (let r = 0; r < span; r++) {
        const k = `${rep.dia_semana}-${startIdx + r}`;
        occupationMap.set(k, { block, isStart: r === 0 });
        cellToBlock.set(k, block);
      }
      i = j;
    }
  });

  // ── motor de empuje ──────────────────────────────────────────────────────────
  const cellsFree = (dia: string, start: number, end: number, exclude: Set<number>) => {
    for (let idx = start; idx < end; idx++) {
      const b = cellToBlock.get(`${dia}-${idx}`);
      if (b && !exclude.has(b.id)) return false;
    }
    return true;
  };

  const otherBlocks = (dia: string, start: number, end: number, excludeId: number): BlockInfo[] => {
    const seen = new Map<number, BlockInfo>();
    for (let idx = start; idx < end; idx++) {
      const b = cellToBlock.get(`${dia}-${idx}`);
      if (b && b.id !== excludeId) seen.set(b.id, b);
    }
    return [...seen.values()];
  };

  const relocate = (block: BlockInfo, dia: string, newStart: number): MovimientoBloque[] =>
    block.members.map((m, k) => ({
      id: m.id,
      dia_semana: dia,
      hora_inicio: HORAS_VALIDAS[newStart + k],
      hora_fin: HORAS_VALIDAS[newStart + k + 1],
    }));

  type MoveResult = {
    mover: { dia: string; start: number; span: number };
    empuje: { dia: string; start: number; span: number } | null;
    sameMat: boolean;     // el bloque tocado es la MISMA materia → se unen (verde)
    movimientos: MovimientoBloque[];
  };

  const matKey = (b: BlockInfo) => `${b.rep.asignatura.id}||${b.rep.docente?.id ?? 'null'}`;

  const computeMove = (block: BlockInfo, dropDia: string, dropIdxRaw: number): MoveResult | null => {
    const m = block.span;
    const S = clamp(dropIdxRaw, 0, ROWS - m);
    const others = otherBlocks(dropDia, S, S + m, block.id);

    if (others.length === 0) {
      return { mover: { dia: dropDia, start: S, span: m }, empuje: null, sameMat: false, movimientos: relocate(block, dropDia, S) };
    }
    if (others.length >= 2) return null;

    const A = others[0];
    const a = A.span;
    const sameMat = matKey(A) === matKey(block);

    // Misma materia → se unen: M se pega contiguo a A sin moverla.
    if (sameMat) {
      const exclude = new Set([block.id]);
      const belowStart = A.startIdx + a;
      const aboveStart = A.startIdx - m;
      const belowOk = belowStart + m <= ROWS && cellsFree(dropDia, belowStart, belowStart + m, exclude);
      const aboveOk = aboveStart >= 0 && cellsFree(dropDia, aboveStart, aboveStart + m, exclude);
      const wantBelow = S >= A.startIdx;
      const mStart = wantBelow ? (belowOk ? belowStart : (aboveOk ? aboveStart : null))
                               : (aboveOk ? aboveStart : (belowOk ? belowStart : null));
      if (mStart !== null) {
        return {
          mover: { dia: dropDia, start: mStart, span: m },
          empuje: { dia: dropDia, start: A.startIdx, span: a },
          sameMat: true,
          movimientos: relocate(block, dropDia, mStart),
        };
      }
      // sin hueco contiguo → cae al reacomodo combinado (mueve ambas, sigue verde)
    }

    const exclude = new Set([block.id, A.id]);
    const preferDown = S <= A.startIdx;     // M ocupa arriba → A baja

    const downOk = S + m + a <= ROWS && cellsFree(dropDia, S + m, S + m + a, exclude);
    const upOk   = S - a >= 0 && cellsFree(dropDia, S - a, S, exclude);

    let mStart = S;
    let aStart: number | null = null;
    if (preferDown) aStart = downOk ? S + m : (upOk ? S - a : null);
    else            aStart = upOk ? S - a : (downOk ? S + m : null);

    if (aStart === null) {
      // ventana combinada de m+a que contenga el drop
      let best: { mStart: number; aStart: number; dist: number } | null = null;
      for (let w = 0; w <= ROWS - (m + a); w++) {
        if (!cellsFree(dropDia, w, w + m + a, exclude)) continue;
        const cmStart = preferDown ? w : w + a;
        const caStart = preferDown ? w + m : w;
        const dist = Math.abs(cmStart - S);
        if (!best || dist < best.dist) best = { mStart: cmStart, aStart: caStart, dist };
      }
      if (!best) return null;
      mStart = best.mStart;
      aStart = best.aStart;
    }

    return {
      mover: { dia: dropDia, start: mStart, span: m },
      empuje: { dia: dropDia, start: aStart, span: a },
      sameMat,
      movimientos: [...relocate(block, dropDia, mStart), ...relocate(A, dropDia, aStart)],
    };
  };

  // ── finalizar (desde listener global de mouseup) ─────────────────────────────
  finalizeRef.current = () => {
    const block = movingRef.current;
    const hc = hoverCellRef.current;
    if (!block || !hc || !onMove) return;
    const res = computeMove(block, hc.dia, hc.idx);
    onMove(res ? res.movimientos : null);
  };

  useEffect(() => {
    const onMM = (e: MouseEvent) => {
      const press = cardPressRef.current;
      if (press && !movingRef.current) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
          movingRef.current = press.block;
          movedRef.current = true;
          setMoving(press.block);
        }
      }
      // Celda bajo el cursor por coordenadas (robusto, no depende de onMouseEnter)
      if (movingRef.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const cellEl = el?.closest('[data-cell]');
        const dc = cellEl?.getAttribute('data-cell');
        if (dc) {
          const dash = dc.lastIndexOf('-');
          const dia = dc.slice(0, dash) as DiaSemana;
          const idx = parseInt(dc.slice(dash + 1), 10);
          const prev = hoverCellRef.current;
          if (!prev || prev.dia !== dia || prev.idx !== idx) {
            hoverCellRef.current = { dia, idx };
            setHoverCell({ dia, idx });
          }
        }
      }
    };
    const onMU = () => {
      if (movingRef.current) finalizeRef.current();
      cardPressRef.current = null;
      movingRef.current = null;
      setMoving(null);
      hoverCellRef.current = null;
      setHoverCell(null);
    };
    window.addEventListener('mousemove', onMM);
    window.addEventListener('mouseup', onMU);
    return () => {
      window.removeEventListener('mousemove', onMM);
      window.removeEventListener('mouseup', onMU);
    };
  }, [onMove]);

  // ── slot-create handlers ─────────────────────────────────────────────────────
  const handleMouseDown = useCallback((dia: DiaSemana, hourIdx: number) => {
    const key = `${dia}-${hourIdx}`;
    if (cellToBlock.has(key)) return;
    isDragging.current = true;
    const newState: DragState = { dia, startIdx: hourIdx, endIdx: hourIdx };
    dragStateRef.current = newState;
    setDragState(newState);
  }, [cellToBlock]);

  const handleCellEnter = useCallback((dia: DiaSemana, hourIdx: number) => {
    if (movingRef.current) {
      hoverCellRef.current = { dia, idx: hourIdx };
      setHoverCell({ dia, idx: hourIdx });
      return;
    }
    if (!isDragging.current) return;
    const prev = dragStateRef.current;
    if (!prev || dia !== prev.dia) return;
    const newState: DragState = { ...prev, endIdx: hourIdx };
    dragStateRef.current = newState;
    setDragState(newState);
  }, []);

  const handleMouseUp = useCallback(() => {
    if (!isDragging.current || !dragStateRef.current) {
      isDragging.current = false;
      dragStateRef.current = null;
      setDragState(null);
      return;
    }
    isDragging.current = false;
    const ds = dragStateRef.current;
    dragStateRef.current = null;
    setDragState(null);
    const minIdx = Math.min(ds.startIdx, ds.endIdx);
    const maxIdx = Math.max(ds.startIdx, ds.endIdx);
    const horaInicio = HORAS_VALIDAS[minIdx];
    const horaFin = HORAS_VALIDAS[Math.min(maxIdx + 1, HORAS_VALIDAS.length - 1)];
    onSlotSelect(ds.dia, horaInicio, horaFin);
  }, [onSlotSelect]);

  const isInDragRange = (dia: DiaSemana, hourIdx: number) => {
    if (!dragState || dragState.dia !== dia) return false;
    const minIdx = Math.min(dragState.startIdx, dragState.endIdx);
    const maxIdx = Math.max(dragState.startIdx, dragState.endIdx);
    return hourIdx >= minIdx && hourIdx <= maxIdx;
  };

  const handleCardMouseDown = (block: BlockInfo, e: React.MouseEvent) => {
    if (!canMove) return;
    // Sin stopPropagation: el mousedown debe llegar a document para que otros
    // dropdowns abiertos se cierren al hacer clic en una tarjeta.
    e.preventDefault();
    movedRef.current = false;
    cardPressRef.current = { block, x: e.clientX, y: e.clientY };
  };

  // prog sintético con el rango COMPLETO del bloque + ids de todas sus filas
  const fullBlockProg = (block: BlockInfo): Programacion => {
    const last = block.members[block.members.length - 1];
    return { ...block.rep, hora_fin: last.hora_fin, _memberIds: block.members.map(mm => mm.id) };
  };

  // ── preview de celdas mientras se mueve ──────────────────────────────────────
  const previewCells = new Map<string, PreviewType>();
  if (moving && hoverCell) {
    const res = computeMove(moving, hoverCell.dia, hoverCell.idx);
    if (res) {
      for (let r = 0; r < res.mover.span; r++) previewCells.set(`${res.mover.dia}-${res.mover.start + r}`, 'ok');
      if (res.empuje) {
        const t: PreviewType = res.sameMat ? 'ok' : 'push';
        for (let r = 0; r < res.empuje.span; r++) previewCells.set(`${res.empuje.dia}-${res.empuje.start + r}`, t);
      }
    } else {
      const s = clamp(hoverCell.idx, 0, ROWS - moving.span);
      for (let r = 0; r < moving.span; r++) previewCells.set(`${hoverCell.dia}-${s + r}`, 'bad');
    }
  }

  const previewBg: Record<PreviewType, string> = {
    ok:   'rgba(34,197,94,0.18)',
    push: 'rgba(245,158,11,0.20)',
    bad:  'rgba(239,68,68,0.18)',
  };
  const previewBorder: Record<PreviewType, string> = {
    ok: '#22c55e', push: '#f59e0b', bad: '#ef4444',
  };

  const Overlay = ({ k }: { k: string }) => {
    const t = previewCells.get(k);
    if (!t) return null;
    return (
      <div
        className="pointer-events-none absolute inset-0.5 z-20 rounded-lg border-2"
        style={{ background: previewBg[t], borderColor: previewBorder[t] }}
      />
    );
  };

  return (
    <div
      className={`w-full select-none overflow-x-auto ${moving ? 'cursor-grabbing' : ''}`}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => { if (isDragging.current) handleMouseUp(); }}
    >
      <table className="w-full border-collapse table-fixed min-w-[860px]">
        <thead>
          <tr>
            <th className="w-[100px] border-b border-gris10 bg-white px-2 py-3 text-xs font-medium text-gris50">
              Hora
            </th>
            {DIAS_SEMANA.map(dia => (
              <th key={dia} className="border-b border-gris10 bg-white px-1 py-3 text-center text-sm font-medium text-gris50" style={{ width: 'calc((100% - 100px) / 6)' }}>
                {dia}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {HORAS_VALIDAS.slice(0, -1).map((hora, hourIdx) => (
            <tr key={hora}>
              <td
                className="border-t border-gris10 px-2 text-center text-[11px] font-normal text-secundario whitespace-nowrap"
                style={{ height: CELL_HEIGHT }}
              >
                {hourRangeLabel(hourIdx)}
              </td>

              {DIAS_SEMANA.map(dia => {
                const cellKey = `${dia}-${hourIdx}`;
                const occupation = occupationMap.get(cellKey);
                const inDrag = isInDragRange(dia, hourIdx);

                if (occupation && !occupation.isStart) {
                  return (
                    <td
                      key={cellKey} data-cell={cellKey}
                      className="relative border-t border-gris10 p-0"
                      style={{ height: CELL_HEIGHT }}
                      onMouseEnter={() => handleCellEnter(dia, hourIdx)}
                    >
                      <Overlay k={cellKey} />
                    </td>
                  );
                }

                if (occupation && occupation.isStart) {
                  const rep = occupation.block.rep;
                  const color = getCardStyle(rep.asignatura.programa, rep.asignatura.compartida_con_id, programaColor);
                  const cardHeight = CELL_HEIGHT * occupation.block.span - 8;
                  const isMovingThis = moving?.id === occupation.block.id;
                  return (
                    <td
                      key={cellKey} data-cell={cellKey}
                      className="relative border-t border-gris10 p-1"
                      style={{ height: CELL_HEIGHT }}
                      onMouseEnter={() => handleCellEnter(dia, hourIdx)}
                    >
                      <Overlay k={cellKey} />
                      <div
                        onMouseDown={(e) => handleCardMouseDown(occupation.block, e)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (movedRef.current) { movedRef.current = false; return; }
                          onCardClick(fullBlockProg(occupation.block), e);
                        }}
                        className={`group absolute left-1 right-1 top-1 z-10 rounded-lg p-2 flex flex-col justify-center gap-0.5 transition-all
                          ${canMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
                          ${isMovingThis ? 'opacity-40' : 'hover:scale-[1.02]'}`}
                        style={{
                          height: cardHeight,
                          background: color.bg,
                          border: `1px solid ${color.border}`,
                        }}
                      >
                        {canMove && (
                          <Move className="absolute right-1.5 top-1.5 h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60" style={{ color: color.text }} />
                        )}
                        <span className="text-[10px] font-semibold leading-tight truncate" style={{ color: color.text }}>
                          {rep.asignatura.grupo} - {rep.asignatura.nombre}
                        </span>
                        <span className="text-[8px] font-medium truncate" style={{ color: color.text }}>
                          Prof. {rep.docente?.nombre || 'Sin docente'}
                        </span>
                        {rep.salon?.nombre && (
                          <span className="text-[8px] font-semibold truncate opacity-80" style={{ color: color.text }}>
                            {rep.salon.nombre}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                }

                if (readOnly) {
                  return (
                    <td
                      key={cellKey} data-cell={cellKey}
                      className="relative border-t border-gris10 p-1"
                      style={{ height: CELL_HEIGHT }}
                      onMouseEnter={() => handleCellEnter(dia, hourIdx)}
                    >
                      <Overlay k={cellKey} />
                    </td>
                  );
                }

                return (
                  <td
                    key={cellKey} data-cell={cellKey}
                    className="relative border-t border-gris10 p-1"
                    style={{ height: CELL_HEIGHT }}
                    onMouseDown={() => handleMouseDown(dia, hourIdx)}
                    onMouseEnter={() => handleCellEnter(dia, hourIdx)}
                  >
                    <Overlay k={cellKey} />
                    <div
                      className={`flex h-full w-full items-center justify-center rounded-lg cursor-pointer transition-colors ${
                        inDrag
                          ? 'bg-primario/10 border-2 border-primario'
                          : 'border border-dashed border-gris30/60 hover:border-gris50 hover:bg-gris10/20'
                      }`}
                    >
                      {!inDrag && <Plus className="h-3.5 w-3.5 text-gris30" />}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
