import Icon from './Icon';
import { BLOCK_COUNT, RECESS_AFTER_BLOCK, WEEKDAYS } from '../utils/formatters';

const BLOCKS = Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1);
// Reuses the 4 color palettes of the agenda grid; each subject keeps the same color.
const TONES = ['MATERIALS', 'EXERCISE', 'PRACTICE', 'OTHER'];
const getTone = (subjectId) => TONES[Math.abs(Number(subjectId) || 0) % TONES.length];
const getRow = (block) => block + 1 + (block > RECESS_AFTER_BLOCK ? 1 : 0);

/*
  Base schedule grid (Mon-Fri x 8 blocks), no dates: it repeats every week.
  - cells: [{ dayOfWeek, blockNumber, title, subtitle, subjectId }]
  - onSelect(dayOfWeek, blockNumber): when present, every slot is clickable (admin editing).
*/
export default function ScheduleBaseGrid({ cells = [], onSelect, emptyLabel = 'Hora libre', addLabel = '+ Asignar clase' }) {
  const slots = new Map(cells.map((cell) => [`${cell.dayOfWeek}-${cell.blockNumber}`, cell]));
  const Item = onSelect ? 'button' : 'div';

  return (
    <div className="sched">
      <div className="sched-grid" role="group" aria-label="Horario base semanal">
        <div className="sched-corner">Bloque</div>
        {WEEKDAYS.map((day, dayIndex) => (
          <div key={day.id} className={`sched-day d-${day.id}`} style={{ '--col': dayIndex + 2, '--ord': (dayIndex + 1) * 100 }}>
            <b>
              <span className="sched-short">{day.short}</span>
              <span className="sched-long">{day.label}</span>
            </b>
          </div>
        ))}

        {BLOCKS.map((block) => (
          <span key={block} className="sched-block" style={{ '--row': getRow(block) }}>{block}</span>
        ))}

        <div className="sched-recess" style={{ '--row': RECESS_AFTER_BLOCK + 2 }}>
          <Icon name="sun" />
          <span>R E C R E O</span>
        </div>
        {WEEKDAYS.map((day, dayIndex) => (
          <div key={`break-${day.id}`} className="sched-break" style={{ '--ord': (dayIndex + 1) * 100 + RECESS_AFTER_BLOCK * 2 + 1 }}>
            <Icon name="sun" />
            <span>R E C R E O</span>
          </div>
        ))}

        {WEEKDAYS.flatMap((day, dayIndex) =>
          BLOCKS.map((block) => {
            const cell = slots.get(`${day.id}-${block}`);
            const position = { '--col': dayIndex + 2, '--row': getRow(block), '--ord': (dayIndex + 1) * 100 + block * 2 };
            const pickProps = onSelect
              ? {
                  type: 'button',
                  onClick: () => onSelect(day.id, block),
                  'aria-label': `${day.label}, bloque ${block}: ${cell ? `${cell.title}, ${cell.subtitle}` : 'sin clase'}`,
                }
              : {};

            return (
              <div key={`${day.id}-${block}`} className="sched-slot" style={position}>
                {cell ? (
                  <Item className={`sched-item t-${getTone(cell.subjectId)}`} {...pickProps}>
                    <small className="sched-n">Bloque {block}</small>
                    <div className="sched-item-top">
                      <b>{cell.title}</b>
                      <span className="sched-dot" />
                    </div>
                    <span className="sched-item-body">{cell.subtitle}</span>
                  </Item>
                ) : (
                  <Item className={`sched-item empty${onSelect ? ' add' : ''}`} {...pickProps}>
                    <small className="sched-n">Bloque {block}</small>
                    <span>{onSelect ? addLabel : emptyLabel}</span>
                  </Item>
                )}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
