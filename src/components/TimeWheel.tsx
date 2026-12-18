import { Clock3 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WHEEL_ITEM, hhmm, pad, wheelIndex } from '../time-wheel';

function WheelColumn({ count, selected, label, onSelect }: { count: number; selected: number; label: string; onSelect: (index: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Put the column on its value once, when the dropdown opens; after that the user scrolls it.
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = selected * WHEEL_ITEM;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div
      ref={ref}
      className="time-wheel-col"
      role="listbox"
      aria-label={label}
      onScroll={() => {
        clearTimeout(timer.current);
        // Commit when the column stops moving (after scroll snapping), not on every frame.
        timer.current = setTimeout(() => {
          if (ref.current) onSelect(wheelIndex(ref.current.scrollTop, count));
        }, 90);
      }}
    >
      <div className="time-wheel-pad" />
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          role="option"
          aria-selected={index === selected}
          className={`time-wheel-item${index === selected ? ' active' : ''}`}
          onClick={() => {
            const column = ref.current;
            if (!column) return;
            if (typeof column.scrollTo === 'function') column.scrollTo({ top: index * WHEEL_ITEM, behavior: 'smooth' });
            else column.scrollTop = index * WHEEL_ITEM;
            onSelect(index);
          }}
        >
          {pad(index)}
        </div>
      ))}
      <div className="time-wheel-pad" />
    </div>
  );
}

/**
 * A 24-hour time field: shows `HH:MM`, and a tap opens a small dropdown under it with an
 * iPhone-style wheel (hours 00–23, minutes 00–59). Unlike `<input type="time">` it never shows
 * AM/PM, whatever the device's clock format. A tap outside the dropdown, or on the field
 * again, closes it; Escape closes it without closing the sheet.
 */
export function TimeWheel({ value, label, hoursLabel, minutesLabel, onChange }: {
  value: string;
  label: string;
  hoursLabel: string;
  minutesLabel: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // The latest value: a column commits after it stops moving, maybe after the other column
  // already changed the value, so it must not use the value from when it started scrolling.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const [hour, minute] = hhmm(value);
  const commit = (part: 'hour' | 'minute', index: number) => {
    const [h, m] = hhmm(latest.current);
    const next = part === 'hour' ? `${pad(index)}:${pad(m)}` : `${pad(h)}:${pad(index)}`;
    latest.current = next;
    onChange(next);
  };

  useEffect(() => {
    if (!open) return;
    // The card lives in a shadow root: composedPath() still includes the nodes inside it.
    const outside = (event: Event) => {
      if (rootRef.current && !event.composedPath().includes(rootRef.current)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="time-wheel-field"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        className={`time-wheel-button${open ? ' active' : ''}`}
        aria-label={`${label}: ${value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{value}</span>
        <Clock3 />
      </button>
      {open && (
        <div className="time-wheel-pop" role="group" aria-label={label}>
          <div className="time-wheel" dir="ltr">
            <div className="time-wheel-band" />
            <WheelColumn count={24} selected={hour} label={hoursLabel} onSelect={(index) => commit('hour', index)} />
            <span className="time-wheel-unit">{hoursLabel}</span>
            <WheelColumn count={60} selected={minute} label={minutesLabel} onSelect={(index) => commit('minute', index)} />
            <span className="time-wheel-unit">{minutesLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
}
