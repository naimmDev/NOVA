import { getPeriodDays } from '../services/agendaService';
import { ACTIVITY_TYPES, BLOCK_COUNT, addDays, getTodayString } from '../utils/formatters';

const BLOCKS = Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1);
const getType = (activityType) => (activityType in ACTIVITY_TYPES ? activityType : 'OTHER');
const getDayNumber = (date) => Number(date.slice(-2));

/*
  Weekly/Biweekly grid (Mon-Fri x 8 blocks) with the activity legend.
  - startDate: "YYYY-MM-DD" of the Monday shown.
  - period: 'WEEKLY' | 'BIWEEKLY'.
  - cells: [{ id/key, date, blockNumber, blockSpan, activityType, subjectName, description, teacherName }].
  - onSelect(date, blockNumber): optional (teacher editor).
*/
export default function ScheduleGrid({
  startDate,
  period = 'WEEKLY',
  cells = [],
  onSelect,
  emptyLabel = '—',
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
          'aria-label': `${day.label} ${getDayNumber(day.date)}, bloque ${block}: ${item.description}`,
        }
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
      <div className="sched-grid" style={{ '--cols': days.length }} role="group" aria-label="Horario de actividades">
        {days.map((day, dayIndex) => (
          <div
            key={day.date}
            className={`sched-day${day.date === today ? ' today' : ''}`}
            style={{ '--col': dayIndex + 2, '--ord': (dayIndex + 1) * 100 }}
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
          ? days.map((day, dayIndex) => (
              <div key={`break-${day.date}`} className="sched-break" style={{ '--ord': (dayIndex + 1) * 100 + recessAfter * 2 + 1 }}>RECREO</div>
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
                  items.map((item) => (
                    <Item
                      key={item.key ?? item.id ?? `${item.date}-${item.blockNumber}-${item.subjectName}`}
                      className={`sched-item t-${getType(item.activityType)}`}
                      title={item.teacherName}
                      {...getPickProps(day, block, item)}
                    >
                      <small className="sched-n">{blockLabel}</small>
                      <b>{item.subjectName}</b>
                      <span>{item.description}</span>
                    </Item>
                  ))
                ) : (
                  <div className="sched-item empty t-OTHER">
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