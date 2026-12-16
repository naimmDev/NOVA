import { ACTIVITY_TYPES, BLOCK_COUNT, WEEKDAYS, addDays } from './formatters';

const SCALE = 2;
const PADDING = 28;
const TITLE_HEIGHT = 64;
const HEADER_HEIGHT = 48;
const LABEL_WIDTH = 44;
const CELL_WIDTH = 200;
const CELL_HEIGHT = 76;
const GAP = 6;
const LEGEND_HEIGHT = 48;
const CELL_TEXT_LINES = 3;

function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const read = (name) => css.getPropertyValue(name).trim();
  return {
    font: getComputedStyle(document.body).fontFamily,
    serif: read('--serif'),
    ink: read('--ink'),
    muted: read('--muted'),
    page: read('--bg'),
    head: read('--p50'),
    types: Object.fromEntries(
      Object.keys(ACTIVITY_TYPES).map((type) => {
        const name = type.toLowerCase();
        return [type, { bg: read(`--act-${name}-bg`), fg: read(`--act-${name}-fg`), line: read(`--act-${name}-line`) }];
      }),
    ),
  };
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const lines = [];
  let line = '';
  String(text).split(/\s+/).filter(Boolean).forEach((word) => {
    const attempt = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(attempt).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = attempt;
    }
  });
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function fillRounded(ctx, x, y, width, height, radius, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCell(ctx, theme, x, y, items) {
  const [first] = items;
  const span = first?.blockSpan === 2 ? 2 : 1;
  const width = CELL_WIDTH - GAP;
  const height = CELL_HEIGHT * span - GAP;
  const colors = theme.types[first && first.activityType in theme.types ? first.activityType : 'OTHER'];

  fillRounded(ctx, x, y, width, height, 10, colors.bg);
  if (!first) return;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.clip();
  fillRounded(ctx, x, y, 4, height, 0, colors.line);
  ctx.fillStyle = colors.fg;
  ctx.textBaseline = 'top';
  ctx.font = `700 13px ${theme.font}`;
  const subject = items.length > 1 ? `${first.subjectName} (+${items.length - 1})` : first.subjectName;
  ctx.fillText(wrapText(ctx, subject, width - 22, 1)[0] ?? '', x + 12, y + 8);
  ctx.font = `500 12px ${theme.font}`;
  wrapText(ctx, first.description, width - 22, span === 2 ? 6 : CELL_TEXT_LINES - 1).forEach((line, index) => {
    ctx.fillText(line, x + 12, y + 26 + index * 15);
  });
  ctx.restore();
}

function drawSchedule(ctx, theme, { title, subtitle, startDate, cells }, width, height) {
  ctx.fillStyle = theme.page;
  ctx.fillRect(0, 0, width, height);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.ink;
  ctx.font = `600 26px ${theme.serif}`;
  ctx.fillText(title, PADDING, PADDING + 26);
  ctx.fillStyle = theme.muted;
  ctx.font = `500 14px ${theme.font}`;
  ctx.fillText(subtitle, PADDING, PADDING + 50);

  const gridLeft = PADDING + LABEL_WIDTH;
  const gridTop = PADDING + TITLE_HEIGHT;
  ctx.textAlign = 'center';
  WEEKDAYS.forEach((day, index) => {
    const x = gridLeft + index * CELL_WIDTH;
    const date = addDays(startDate, day.id - 1);
    fillRounded(ctx, x, gridTop, CELL_WIDTH - GAP, HEADER_HEIGHT - GAP, 10, theme.head);
    ctx.fillStyle = theme.ink;
    ctx.font = `700 13px ${theme.font}`;
    ctx.fillText(`${day.label} ${Number(date.slice(-2))}`, x + (CELL_WIDTH - GAP) / 2, gridTop + 25);
  });

  ctx.textBaseline = 'middle';
  for (let block = 1; block <= BLOCK_COUNT; block += 1) {
    const y = gridTop + HEADER_HEIGHT + (block - 1) * CELL_HEIGHT;
    ctx.fillStyle = theme.muted;
    ctx.font = `700 13px ${theme.font}`;
    ctx.fillText(String(block), PADDING + LABEL_WIDTH / 2 - GAP / 2, y + (CELL_HEIGHT - GAP) / 2);
  }

  ctx.textAlign = 'left';
  WEEKDAYS.forEach((day, dayIndex) => {
    const date = addDays(startDate, day.id - 1);
    for (let block = 1; block <= BLOCK_COUNT; block += 1) {
      const prevItems = cells.filter((cell) => cell.date === date && cell.blockNumber === block - 1);
      const items = cells.filter((cell) => cell.date === date && cell.blockNumber === block);
      if (prevItems.some((item) => item.blockSpan === 2) && !items.length) continue;
      drawCell(ctx, theme, gridLeft + dayIndex * CELL_WIDTH, gridTop + HEADER_HEIGHT + (block - 1) * CELL_HEIGHT, items);
    }
  });

  let legendX = PADDING;
  const legendY = gridTop + HEADER_HEIGHT + BLOCK_COUNT * CELL_HEIGHT + 22;
  ctx.font = `500 13px ${theme.font}`;
  Object.entries(ACTIVITY_TYPES).forEach(([type, label]) => {
    fillRounded(ctx, legendX, legendY - 7, 14, 14, 4, theme.types[type].line);
    ctx.fillStyle = theme.muted;
    ctx.fillText(label, legendX + 22, legendY);
    legendX += 22 + ctx.measureText(label).width + 28;
  });
}

export function downloadScheduleImage(schedule) {
  const theme = readTheme();
  const width = PADDING * 2 + LABEL_WIDTH + CELL_WIDTH * WEEKDAYS.length;
  const height = PADDING * 2 + TITLE_HEIGHT + HEADER_HEIGHT + CELL_HEIGHT * BLOCK_COUNT + LEGEND_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available'));
  ctx.scale(SCALE, SCALE);
  drawSchedule(ctx, theme, schedule, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not create the image'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `nova-horario-${schedule.startDate}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}