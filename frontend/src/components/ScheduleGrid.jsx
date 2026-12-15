import { ACTIVITY_TYPES, BLOCK_COUNT, WEEKDAYS, addDays, getTodayString } from '../utils/formatters';

const BLOCKS = Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1);
const getType = (tipo) => (tipo in ACTIVITY_TYPES ? tipo : 'SIN_ASIGNACION');
const getDayNumber = (date) => Number(date.slice(-2));

/*
  Weekly grid (Mon-Fri x blocks) with the activity legend.
  - weekStart: "YYYY-MM-DD" of the Monday shown.
  - cells: [{ key, dia, bloque, tipo, subject, detalle, teacher }] (see getWeekCells).
  - onSelect(dia, bloque): optional. Makes the filled cells clickable (teacher editor).
  - emptyLabel: text of the slots without a cell. recessAfter: block after which the recess row is drawn.
  On wide containers it is a grid; on narrow ones it becomes a list grouped by day.
*/
export default function ScheduleGrid({ weekStart, cells, onSelect, emptyLabel = '—', recessAfter }) {
  const today = getTodayString();
  const days = WEEKDAYS.map((day) => ({ ...day, date: addDays(weekStart, day.id - 1) }));
  const slots = new Map();
  cells.forEach((cell) => {
    const key = `${cell.dia}-${cell.bloque}`;
    slots.set(key, [...(slots.get(key) ?? []), cell]);
  });

  const Item = onSelect ? 'button' : 'div';
  const getRow = (block) => block + 1 + (recessAfter && block > recessAfter ? 1 : 0);
  const getPickProps = (day, block, item) =>
    onSelect
      ? { type: 'button', onClick: () => onSelect(day.id, block), 'aria-label': `${day.label}, bloque ${block}: ${item.detalle}` }
      : {};

  return (
    <div className="sched">
      <ul className="sched-legend" aria-label="Leyenda de actividades">
        {Object.entries(ACTIVITY_TYPES).map(([type, label]) => (
          <li key={type}>
            <span className={`sched-dot t-${type}`} />
            {label}
          </li>
        ))}
      </ul>
      <div className="sched-grid" role="group" aria-label="Horario semanal">
        {days.map((day) => (
          <div
            key={day.id}
            className={`sched-day${day.date === today ? ' today' : ''}`}
            style={{ '--col': day.id + 1, '--ord': day.id * 100 }}
          >
            <b>
              <span className="sched-short">{day.short}</span>
              <span className="sched-long">{day.label}</span>
            </b>
            <span>{getDayNumber(day.date)}</span>
          </div>
        ))}
        {BLOCKS.map((block) => (
          <span key={block} className="sched-block" style={{ '--row': getRow(block) }}>{block}</span>
        ))}
        {recessAfter ? <div className="sched-recess" style={{ '--row': recessAfter + 2 }}>RECREO</div> : null}
        {recessAfter
          ? days.map((day) => (
              <div key={`break-${day.id}`} className="sched-break" style={{ '--ord': day.id * 100 + recessAfter * 2 + 1 }}>RECREO</div>
            ))
          : null}
        {days.flatMap((day) =>
          BLOCKS.map((block) => {
            const items = slots.get(`${day.id}-${block}`) ?? [];
            return (
              <div
                key={`${day.id}-${block}`}
                className="sched-slot"
                style={{ '--col': day.id + 1, '--row': getRow(block), '--ord': day.id * 100 + block * 2 }}
              >
                {items.length ? (
                  items.map((item) => (
                    <Item
                      key={item.key}
                      className={`sched-item t-${getType(item.tipo)}`}
                      title={item.teacher}
                      {...getPickProps(day, block, item)}
                    >
                      <small className="sched-n">Bloque {block}</small>
                      <b>{item.subject}</b>
                      <span>{item.detalle}</span>
                    </Item>
                  ))
                ) : (
                  <div className="sched-item empty t-SIN_ASIGNACION">
                    <small className="sched-n">Bloque {block}</small>
                    <span aria-label={emptyLabel === '—' ? 'Sin asignación' : undefined}>{emptyLabel}</span>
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