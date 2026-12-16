import { BLOCK_COUNT, RECESS_AFTER_BLOCK, WEEKDAYS, addDays } from './formatters';

const DAYS_CANVAS = [
  { id: 1, name: 'Lunes',     bg: '#fef3c7', fg: '#92400e', bd: '#fde68a' },
  { id: 2, name: 'Martes',    bg: '#fce7f3', fg: '#9d174d', bd: '#fbcfe8' },
  { id: 3, name: 'Miércoles', bg: '#dcfce7', fg: '#166534', bd: '#bbf7d0' },
  { id: 4, name: 'Jueves',    bg: '#ede9fe', fg: '#5b21b6', bd: '#ddd6fe' },
  { id: 5, name: 'Viernes',   bg: '#ffedd5', fg: '#9a3412', bd: '#fed7aa' },
];

const TAG_COLORS = {
  MATERIALS: { label: 'Materiales',                  bg: '#fef9c3', bd: '#facc15', fg: '#854d0e', dot: '#eab308' },
  EXERCISE:  { label: 'Ejercicio / Eval.',           bg: '#dcfce7', bd: '#4ade80', fg: '#166534', dot: '#22c55e' },
  PRACTICE:  { label: 'Práctica / Taller',           bg: '#fee2e2', bd: '#f87171', fg: '#991b1b', dot: '#ef4444' },
  OTHER:     { label: 'Sin asignación / Tema nuevo', bg: '#ffffff', bd: '#dcdfee', fg: '#4b4266', dot: '#94a3b8' },
};

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const paragraphs = String(text ?? '').split(/\r?\n/);
  const lines = [];
  let truncated = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const words = paragraphs[pIdx].split(/\s+/).filter(Boolean);
    if (!words.length) continue;

    let current = '';
    for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
      const word = words[wIdx];
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) {
          lines.push(current);
          if (lines.length === maxLines) {
            truncated = true;
            break;
          }
        }
        current = word;
      }
    }

    if (truncated) break;

    if (current) {
      lines.push(current);
      if (lines.length === maxLines) {
        if (paragraphs.slice(pIdx + 1).some((p) => p.trim())) {
          truncated = true;
        }
        break;
      }
    }
  }

  if (truncated && lines.length === maxLines) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/.{0,3}$/, '')}…`;
  }

  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function downloadScheduleImage({
  studentName,
  groupName = '',
  weekLabel,
  startDate,
  cells = [],
  notesText = 'No hay observaciones generales registradas para esta semana.',
}) {
  const width = 1240;
  const scale = 2;

  const startX = 28;
  const startY = 184;
  const gap = 10;
  const numColW = 64;
  const dayColW = (width - 56 - numColW - gap * 5) / 5;
  const headerH = 44;
  const rowH = 78;
  const recessH = 34;

  const gridBodyTop = startY + headerH + gap;
  const getRowY = (block) =>
    gridBodyTop + (block - 1) * (rowH + gap) + (block > RECESS_AFTER_BLOCK ? recessH + gap : 0);

  const notesY = getRowY(BLOCK_COUNT) + rowH + 14;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available'));

  const resolvedNotes = notesText?.trim() || 'No hay observaciones generales registradas para esta semana.';
  ctx.font = '400 13px system-ui, sans-serif';
  const noteLines = wrapCanvasText(ctx, resolvedNotes, width - 92, 10);
  const notesH = Math.max(76, 48 + noteLines.length * 18 + 14);
  const height = notesY + notesH + 24;

  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);

  // Page background
  ctx.fillStyle = '#fbfaff';
  ctx.fillRect(0, 0, width, height);

  // Header Banner (NOVA Deep Purple Gradient)
  const grad = ctx.createLinearGradient(0, 0, width, 120);
  grad.addColorStop(0, '#25104a');
  grad.addColorStop(0.6, '#341866');
  grad.addColorStop(1, '#4f2a8f');
  drawRoundedRect(ctx, 28, 24, width - 56, 98, 22);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('NOVA · Horario Escolar', 56, 68);

  ctx.fillStyle = '#e9d5ff';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText(`C.E.B.G. Aminta Martínez  ·  ${studentName} (${groupName})`, 56, 96);

  // Week Pill on Right
  drawRoundedRect(ctx, width - 340, 48, 286, 48, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(weekLabel, width - 197, 77);
  ctx.textAlign = 'left';

  // Legend Pills
  let lx = 32;
  const ly = 138;
  ctx.font = '600 13px system-ui, sans-serif';
  Object.values(TAG_COLORS).forEach((item) => {
    const textW = ctx.measureText(item.label).width;
    const pillW = textW + 38;
    drawRoundedRect(ctx, lx, ly, pillW, 30, 15);
    ctx.fillStyle = item.bg;
    ctx.fill();
    ctx.strokeStyle = item.bd;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lx + 15, ly + 15, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = item.dot;
    ctx.fill();

    ctx.fillStyle = item.fg;
    ctx.fillText(item.label, lx + 26, ly + 19.5);
    lx += pillW + 12;
  });

  // Header Row: BLOQUE + Mon-Fri
  drawRoundedRect(ctx, startX, startY, numColW, headerH, 12);
  ctx.fillStyle = '#efe9fa';
  ctx.fill();
  ctx.fillStyle = '#4f2a8f';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BLOQUE', startX + numColW / 2, startY + 26);

  DAYS_CANVAS.forEach((day, idx) => {
    const x = startX + numColW + gap + idx * (dayColW + gap);
    drawRoundedRect(ctx, x, startY, dayColW, headerH, 12);
    ctx.fillStyle = day.bg;
    ctx.fill();
    ctx.strokeStyle = day.bd;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = day.fg;
    ctx.font = '700 16px Georgia, serif';
    ctx.fillText(day.name, x + dayColW / 2, startY + 28);
  });

  // Recess Row between Block 4 and Block 5
  const recessY = gridBodyTop + RECESS_AFTER_BLOCK * (rowH + gap);
  drawRoundedRect(ctx, startX, recessY, width - 56, recessH, 12);
  ctx.fillStyle = '#f3ecff';
  ctx.fill();
  ctx.strokeStyle = '#bec3db';
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#4f2a8f';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R  E  C  R  E  O', width / 2, recessY + 21);

  // Block numbers 1..8
  for (let block = 1; block <= BLOCK_COUNT; block += 1) {
    const y = getRowY(block);
    drawRoundedRect(ctx, startX, y, numColW, rowH, 12);
    ctx.fillStyle = '#f6f3fc';
    ctx.fill();
    ctx.strokeStyle = '#dcdfee';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#6538b5';
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(block), startX + numColW / 2, y + 46);
  }

  // Day Cells (respecting blockSpan === 2 & RECREO alignment)
  ctx.textAlign = 'left';
  WEEKDAYS.forEach((day, idx) => {
    const date = addDays(startDate, day.id - 1);
    const x = startX + numColW + gap + idx * (dayColW + gap);

    for (let block = 1; block <= BLOCK_COUNT; block += 1) {
      const prevItems = cells.filter((c) => c.date === date && c.blockNumber === block - 1);
      if (prevItems.some((c) => c.blockSpan === 2)) continue;

      const items = cells.filter((c) => c.date === date && c.blockNumber === block);
      const first = items[0];
      const span = first?.blockSpan === 2 ? 2 : 1;
      const cellH = span === 2 ? rowH * 2 + gap : rowH;
      const y = getRowY(block);

      if (first) {
        const tag = TAG_COLORS[first.activityType in TAG_COLORS ? first.activityType : 'OTHER'];
        const hasTask = Boolean(first.description && first.description.trim());

        drawRoundedRect(ctx, x, y, dayColW, cellH, 12);
        ctx.fillStyle = tag.bg;
        ctx.fill();
        ctx.strokeStyle = tag.bd;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.fillStyle = '#1f1638';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(wrapCanvasText(ctx, first.subjectName, dayColW - 34, 1)[0] ?? '', x + 12, y + 22);

        if (hasTask) {
          ctx.beginPath();
          ctx.arc(x + dayColW - 14, y + 17, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = tag.dot;
          ctx.fill();

          ctx.fillStyle = tag.fg;
          ctx.font = '500 11.5px system-ui, sans-serif';
          const lines = wrapCanvasText(ctx, first.description, dayColW - 24, span === 2 ? 6 : 3);
          lines.forEach((line, lIdx) => {
            ctx.fillText(line, x + 12, y + 40 + lIdx * 14);
          });
        } else {
          ctx.fillStyle = '#8b83a3';
          ctx.font = 'italic 11.5px system-ui, sans-serif';
          ctx.fillText('Sin tarea', x + 12, y + 44);
        }
      } else {
        drawRoundedRect(ctx, x, y, dayColW, cellH, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#eceef7';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  });

  // General Notes Box at Bottom
  drawRoundedRect(ctx, startX, notesY, width - 56, notesH, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#dcdfee';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#4f2a8f';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText(`Notas generales de la semana (${groupName})`, startX + 18, notesY + 26);

  ctx.fillStyle = '#1f1638';
  ctx.font = '400 13px system-ui, sans-serif';
  noteLines.forEach((line, i) => {
    ctx.fillText(line, startX + 18, notesY + 48 + i * 18);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not create the image'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NOVA_Horario_${groupName.replace(/[^a-zA-Z0-9]/g, '')}_${startDate}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}