import Icon from './Icon';
import { getPeriodDays } from '../services/agendaService';
import { ACTIVITY_TYPES, BLOCK_COUNT, getTodayString } from '../utils/formatters';

const BLOCKS = Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1);
const getType = (activityType) => (activityType in ACTIVITY_TYPES ? activityType : 'OTHER');
const getDayNumber = (date) => Number(date.slice(-2));

/*
  Weekly grid (Mon-Fri x 8 blocks) aligned to demo_agenda_tres_vistas.html.
  - mode: 'teacher' | 'student'
  - locked: true when edit deadline passed (teacher view shows cursor not-allowed).
*/
export default function ScheduleGrid({
  startDate,
  period = 'WEEKLY',
  mode = 'student',
  locked = false,
  cells = [],
  onSelect,
  emptyLabel = mode === 'teacher' ? 'Hora libre' : '—',
  recessAfter,
}) {
  const today = getTodayString();
  const days = getPeriodDays(startDate, period);
  const slots = new Map();
  cells.forEach((cell) => {
    const key = `${cell.date}-${cell.blockNumber}`;
    slots.set(key, [...(slots.get(key) ?? []), cell]);
  });

  const Item = onSelect ? 'button' : 'div';
  const getRow = (block) => block + 1 + (recessAfter && block > recessAfter ? 1 : 0);
  const getPickProps = (day, block, item) =>
    onSelect
      ? {
          type: 'button',
          onClick: () => onSelect(day.date, block),
          'aria-label': `${day.label} ${getDayNumber(day.date)}, bloque ${block}: ${item.description || 'Sin asignación'}`,
        }
      : {};

  return (
    <div className="sched">
      <ul className="sched-legend" aria-label="Leyenda de actividades">
        <li className="sched-legend-title">Leyenda de actividades:</li>
        {Object.entries(ACTIVITY_TYPES).map(([type, label]) => (
          <li key={type} className={`sched-pill t-${type}`}>
            <span className="sched-dot" />
            {label}
          </li>
        ))}
      </ul>

      <div className="sched-grid" role="group" aria-label="Horario semanal">
        <div className="sched-corner">Bloque</div>
        {days.map((day, dayIndex) => (
          <div
            key={day.date}
            className={`sched-day d-${day.dayOfWeek}${day.date === today ? ' today' : ''}`}
            style={{ '--col': dayIndex + 2, '--ord': (dayIndex + 1) * 100 }}
          >
            <b>
              <span className="sched-short">{day.label}</span>
              <span className="sched-long">{day.label}</span>
            </b>
            <span>{getDayNumber(day.date)}</span>
          </div>
        ))}

        {BLOCKS.map((block) => (
          <span key={block} className="sched-block" style={{ '--row': getRow(block) }}>{block}</span>
        ))}

        {recessAfter ? (
          <div className="sched-recess" style={{ '--row': recessAfter + 2 }}>
            <Icon name="sun" />
            <span>R E C R E O</span>
          </div>
        ) : null}

        {recessAfter
          ? days.map((day, dayIndex) => (
              <div key={`break-${day.date}`} className="sched-break" style={{ '--ord': (dayIndex + 1) * 100 + recessAfter * 2 + 1 }}>
                <Icon name="sun" />
                <span>R E C R E O</span>
              </div>
            ))
          : null}

        {days.flatMap((day, dayIndex) =>
          BLOCKS.map((block) => {
            const items = slots.get(`${day.date}-${block}`) ?? [];
            const prevItems = slots.get(`${day.date}-${block - 1}`) ?? [];
            const coveredByPrevious = prevItems.some((item) => item.blockSpan === 2);
            if (coveredByPrevious) return null;

            const isSpanTwo = items.some((item) => item.blockSpan === 2);
            const blockLabel = isSpanTwo ? `Bloques ${block}–${block + 1}` : `Bloque ${block}`;

            return (
              <div
                key={`${day.date}-${block}`}
                className={`sched-slot${isSpanTwo ? ' span-2' : ''}`}
                style={{ '--col': dayIndex + 2, '--row': getRow(block), '--ord': (dayIndex + 1) * 100 + block * 2 }}
              >
                {items.length ? (
                  items.map((item) => {
                    const hasTask = Boolean(item.description && item.description.trim());
                    const showDot = mode === 'teacher' || hasTask;
                    const emptyText = mode === 'teacher'
                      ? (locked ? 'Sin asignación' : '+ Agregar asignación')
                      : 'Sin tarea';

                    return (
                      <Item
                        key={item.key ?? item.id ?? `${item.date}-${item.blockNumber}-${item.subjectName}`}
                        className={`sched-item t-${getType(item.activityType)}${mode === 'student' ? ' student-cell' : ''}${locked && mode === 'teacher' ? ' locked' : ''}`}
                        title={item.teacherName}
                        {...getPickProps(day, block, item)}
                      >
                        <small className="sched-n">{blockLabel}</small>
                        <div className="sched-item-top">
                          <b>{item.subjectName}</b>
                          {showDot && <span className="sched-dot" />}
                        </div>
                        <span className={`sched-item-body${hasTask ? '' : ' placeholder'}`}>
                          {hasTask ? item.description : emptyText}
                        </span>
                      </Item>
                    );
                  })
                ) : (
                  <div className="sched-item empty">
                    <small className="sched-n">Bloque {block}</small>
                    <span aria-label={emptyLabel === '—' ? 'Sin clase' : undefined}>{emptyLabel}</span>
                  </div>
                )}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}