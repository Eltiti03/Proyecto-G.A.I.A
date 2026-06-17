import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Programacion, HORAS_VALIDAS } from '../../../core/entities/programacion.entity';
import api from '../../../infrastructure/api/api';
import unilibreLogo from '../../../assets/images/unilibre-logo.png';

const ALL_HOURS = HORAS_VALIDAS;

const HORA_LABEL: Record<string, string> = {
  '06:00:00': '6:00 - 7:00',
  '07:00:00': '7:00 - 8:00',
  '08:00:00': '8:00 - 9:00',
  '09:00:00': '9:00 - 10:00',
  '10:00:00': '10:00 - 11:00',
  '11:00:00': '11:00 - 12:00',
  '12:00:00': '12:00 - 13:00',
  '13:00:00': '13:00 - 14:00',
  '14:00:00': '14:00 - 15:00',
  '15:00:00': '15:00 - 16:00',
  '16:00:00': '16:00 - 17:00',
  '17:00:00': '17:00 - 18:00',
  '18:00:00': '18:00 - 19:00',
  '19:00:00': '19:00 - 20:00',
  '20:00:00': '20:00 - 21:00',
  '21:00:00': '21:00 - 22:00',
};

const DIAS = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado'] as const;
const DIA_LABEL: Record<string, string> = {
  Lunes: 'LUNES', Martes: 'MARTES', Miercoles: 'MIÉRCOLES',
  Jueves: 'JUEVES', Viernes: 'VIERNES', Sabado: 'SÁBADO',
};

function cellColors(programa: string): { bg: string; color: string } {
  switch (programa.toLowerCase()) {
    case 'sistemas':   return { bg: '#D6EEF8', color: '#0D47A1' };
    case 'industrial': return { bg: '#FFE0EC', color: '#880E4F' };
    case 'mixto':      return { bg: '#EDE7F6', color: '#4527A0' };
    default:           return { bg: '#F3F4F6', color: '#1E293B' };
  }
}

const BORDER = '1px solid #5a5a5a';

function buildPageHTML(
  programaciones: Programacion[],
  nivel: number,
  programaLabel: string,
  semestre: string,
  grupoLetra: string,
): string {
  const cellMap = new Map<string, Programacion[]>();
  programaciones
    .filter(p => p.asignatura.nivel === nivel && p.dia_semana && p.hora_inicio)
    .forEach(p => {
      const key = `${p.dia_semana}-${p.hora_inicio}`;
      const arr = cellMap.get(key) ?? [];
      arr.push(p);
      cellMap.set(key, arr);
    });

  const TH = `border:${BORDER};padding:12px 6px;background:#fff;font-weight:700;font-size:11px;
    text-transform:uppercase;letter-spacing:0.3px;height:38px;text-align:center;vertical-align:middle;`;
  const HOUR_TD = `border:${BORDER};padding:10px 8px;background:#fff;font-weight:700;font-size:11px;
    text-align:center;vertical-align:middle;white-space:nowrap;`;
  const EMPTY_TD = `border:${BORDER};background:#fff;`;

  const headerCols = DIAS.map(d => `<th style="${TH}">${DIA_LABEL[d]}</th>`).join('');

  const rows = ALL_HOURS.map(hora => {
    const cells = DIAS.map(dia => {
      const progs = cellMap.get(`${dia}-${hora}`);
      if (!progs?.length) return `<td style="${EMPTY_TD}"></td>`;

      const programs = [...new Set(progs.map(p => p.asignatura.programa.toLowerCase()))];
      const dominantProg = programs.length === 1 ? programs[0] : 'mixto';
      const { bg, color } = cellColors(dominantProg);

      const blocks = progs.map((p, i) => {
        const c = cellColors(p.asignatura.programa);
        const sep = i > 0 ? `border-top:1px dashed ${c.color}33;margin-top:4px;padding-top:4px;` : '';
        return `
          <div style="${sep}">
            <div style="font-weight:700;color:${c.color};font-size:10px;line-height:1.35;">${p.asignatura.grupo} - ${p.asignatura.nombre}</div>
            <div style="color:${c.color};font-size:9px;margin-top:2px;opacity:0.85;">${p.docente?.nombre ?? 'Sin asignar'}</div>
            ${p.salon?.nombre ? `<div style="color:${c.color};font-size:9px;margin-top:1px;opacity:0.7;font-weight:600;">🏫 ${p.salon.nombre}</div>` : ''}
          </div>`;
      }).join('');

      return `<td style="background:${bg};border:${BORDER};vertical-align:middle;padding:8px 10px;text-align:left;">
        ${blocks}
      </td>`;
    }).join('');

    return `<tr style="height:56px;">
      <td style="${HOUR_TD}">${HORA_LABEL[hora] ?? hora}</td>
      ${cells}
    </tr>`;
  }).join('');

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;padding:16px 8px;width:1100px;box-sizing:border-box;background:#fff;">
      <div style="display:grid;grid-template-columns:1fr 2fr 1fr;align-items:center;gap:16px;padding:8px 4px 18px;">

        <div style="font-size:64px;font-weight:700;letter-spacing:-1px;line-height:1;color:#111;">${nivel}${grupoLetra}</div>

        <div style="display:flex;align-items:center;justify-content:center;gap:14px;text-align:center;">
          <img src="${unilibreLogo}" alt="Logo Unilibre" style="width:64px;height:64px;object-fit:contain;flex-shrink:0;" />
          <div style="display:flex;flex-direction:column;gap:2px;font-size:11px;font-weight:700;line-height:1.35;text-transform:uppercase;letter-spacing:0.2px;">
            <span>Universidad Libre Seccional Barranquilla</span>
            <span>${programaLabel}</span>
            <span>Horario de Clases ${semestre} — Semestre ${nivel}${grupoLetra}</span>
          </div>
        </div>

        <div style="text-align:right;font-size:14px;font-weight:700;line-height:1.3;text-transform:uppercase;">
          PENSUM<br/>${nivel}${grupoLetra} SEM
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:10.5px;background:#fff;">
        <colgroup>
          <col style="width:11%"/>
          ${DIAS.map(() => '<col style="width:14.8%"/>').join('')}
        </colgroup>
        <thead>
          <tr>
            <th style="${TH}">HORA</th>
            ${headerCols}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

async function renderToPDF(pdf: jsPDF, html: string, addPage: boolean): Promise<void> {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:-9999px;top:0;z-index:-9999;pointer-events:none;';
  wrap.innerHTML = html;
  document.body.appendChild(wrap);
  try {
    const canvas = await html2canvas(wrap.firstElementChild as HTMLElement, {
      scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false,
    });
    if (addPage) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const margin = 5;
    const maxW = pdfW - margin * 2;
    const maxH = pdfH - margin * 2;
    const ar = canvas.width / canvas.height;
    let w = maxW;
    let h = w / ar;
    if (h > maxH) { h = maxH; w = h * ar; }
    pdf.addImage(imgData, 'JPEG', (pdfW - w) / 2, (pdfH - h) / 2, w, h);
  } finally {
    document.body.removeChild(wrap);
  }
}

/** Export current semestre + grupo (1 page PDF) */
export async function exportHorarioPDF(
  programaciones: Programacion[],
  programa: string,
  nivel: number,
  programaLabel: string,
  semestre = '2025-2',
  grupoLetra = 'A',
): Promise<void> {
  const html = buildPageHTML(programaciones, nivel, programaLabel, semestre, grupoLetra);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:-9999px;top:0;z-index:-9999;pointer-events:none;';
  wrap.innerHTML = html;
  document.body.appendChild(wrap);
  try {
    const canvas = await html2canvas(wrap.firstElementChild as HTMLElement, {
      scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false,
    });
    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const margin = 5;
    const maxW = pdfW - margin * 2;
    const maxH = pdfH - margin * 2;
    const ar = canvas.width / canvas.height;
    let w = maxW; let h = w / ar;
    if (h > maxH) { h = maxH; w = h * ar; }
    pdf.addImage(imgData, 'JPEG', (pdfW - w) / 2, (pdfH - h) / 2, w, h);
  } finally {
    document.body.removeChild(wrap);
  }
  pdf.save(`horario-${programa}-sem${nivel}${grupoLetra}.pdf`);
}

/** Export all semestres + grupos for a given programa (multi-page PDF) */
export async function exportTodosSemestresPDF(
  programa: string,
  programaLabel: string,
  semestre = '2025-2',
): Promise<void> {
  const { data } = await api.get('/programacion/');
  const all: Programacion[] = Array.isArray(data) ? data : (data.results ?? data.items ?? []);

  // Ids de asignaturas de este programa (vía lista `programas` del backend; incluye mixtas
  // que tengan a `programa` entre sus programas, y excluye las que no).
  const { data: asigData } = await api.get('/asignaturas/');
  const asigList: any[] = Array.isArray(asigData) ? asigData : (asigData.results ?? asigData.data ?? []);
  const prog = programa.toLowerCase();
  const idsDelPrograma = new Set<number>(
    asigList
      .filter(a => (a.programas?.length ? a.programas : [a.programa])
        .map((c: string) => c?.toLowerCase()).includes(prog))
      .map(a => a.id),
  );

  const filtered = all.filter(p => p.asignatura && idsDelPrograma.has(p.asignatura.id));

  if (filtered.length === 0) {
    alert(`Sin programaciones para ${programaLabel}.`);
    return;
  }

  // Group by (nivel, grupo_letra)
  const comboMap = new Map<string, { nivel: number; letra: string; progs: Programacion[] }>();
  filtered.forEach(p => {
    const letra = p.grupo_letra ?? p.asignatura.grupo ?? 'A';
    const nivel = p.asignatura.nivel;
    const key = `${nivel}-${letra}`;
    if (!comboMap.has(key)) {
      comboMap.set(key, { nivel, letra, progs: [] });
    }
    comboMap.get(key)!.progs.push(p);
  });

  const combos = Array.from(comboMap.values()).sort((a, b) =>
    a.nivel !== b.nivel ? a.nivel - b.nivel : a.letra.localeCompare(b.letra)
  );

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  for (let i = 0; i < combos.length; i++) {
    const { nivel, letra, progs } = combos[i];
    const html = buildPageHTML(progs, nivel, programaLabel, semestre, letra);
    await renderToPDF(pdf, html, i > 0);
  }

  pdf.save(`horario-completo-${programa}.pdf`);
}
