"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DayPicker } from "react-day-picker";
import * as Popover from "@radix-ui/react-popover";
import { ru } from "date-fns/locale";
import { format } from "date-fns";
import { userNow } from "@/lib/timezone";
import { useUserTimezone } from "@/lib/timezone-client";

type Props = {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  minDate?: string;
  maxDate?: string;
  error?: string;
  "aria-label": string;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function parse(value: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!m) return undefined;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3] || d.getHours() !== +(m[4] || 0) || d.getMinutes() !== +(m[5] || 0)) return undefined;
  return d;
}

function serialize(d: Date, withTime: boolean) {
  const date = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  return withTime ? date + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) : date;
}

function TimeField({ value, max, label, onChange }: { value: number; max: number; label: string; onChange: (n: number) => void }) {
  const [text, setText] = useState(pad(value));
  useEffect(() => {
    setText((old) => (old !== "" && Number(old) === value ? old : pad(value)));
  }, [value]);
  return (
    <input
      className="dtp-time-input"
      type="text"
      inputMode="numeric"
      maxLength={2}
      aria-label={label}
      value={text}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
        if (raw === "") {
          setText("");
          return;
        }
        const n = Math.min(max, Number(raw));
        setText(n === Number(raw) ? raw : pad(n));
        onChange(n);
      }}
      onBlur={() => {
        if (text === "") {
          setText("00");
          onChange(0);
        } else {
          setText(pad(Number(text)));
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = e.key === "ArrowUp" ? (value >= max ? 0 : value + 1) : value <= 0 ? max : value - 1;
          setText(pad(next));
          onChange(next);
        }
      }}
    />
  );
}

function wallNow() {
  return parse(userNow())!;
}

export function dateRangeError(value: string, minDate?: string, maxDate?: string) {
  if (!value) return "";
  const show = (v: string) => {
    const [d, t] = v.split("T");
    return d.split("-").reverse().join(".") + (t ? " " + t : "");
  };
  if (minDate && value < minDate) return "Нельзя выбрать дату и время раньше " + show(minDate);
  if (maxDate && value > maxDate) return "Нельзя выбрать дату и время позже " + show(maxDate);
  return "";
}

function BasePicker({ value, onChange, required, minDate, maxDate, error, "aria-label": label, withTime }: Props & { withTime: boolean }) {
  useUserTimezone();
  const [open, setOpen] = useState(false);
  const selected = parse(value);
  const [month, setMonth] = useState<Date>(() => selected ?? wallNow());
  const display = selected ? format(selected, withTime ? "dd.MM.yyyy HH:mm" : "dd.MM.yyyy") : "";
  const [manual, setManual] = useState(display);
  const [invalid, setInvalid] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setManual(display);
    setInvalid(false);
  }, [display, open]);

  function commit(d: Date) {
    onChange(serialize(d, withTime));
    setMonth(d);
  }

  function commitManual() {
    const raw = manual.trim();
    if (raw === display) return;
    if (!raw) {
      onChange("");
      setInvalid(false);
      return;
    }
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?$/.exec(raw);
    const d = m ? parse(m[3] + "-" + pad(+m[2]) + "-" + pad(+m[1]) + "T" + pad(+(m[4] ?? selected?.getHours() ?? 0)) + ":" + pad(+(m[5] ?? selected?.getMinutes() ?? 0))) : undefined;
    if (!d) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    commit(d);
  }

  function selectDay(day: Date) {
    const base = selected ?? wallNow();
    let next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), base.getHours(), base.getMinutes());
    const candidate = serialize(next, withTime);
    if (minDate && candidate < minDate) next = parse(minDate) ?? next;
    if (maxDate && candidate > maxDate) next = parse(maxDate) ?? next;
    commit(next);
  }

  function setTime(part: "hours" | "minutes", n: number) {
    const d = new Date(selected ?? wallNow());
    if (part === "hours") d.setHours(n);
    else d.setMinutes(n);
    d.setSeconds(0, 0);
    commit(d);
  }

  const time = selected ?? wallNow();
  const rangeError = dateRangeError(value, minDate, maxDate);
  const message = error !== undefined ? error : rangeError;

  function isDisabledDay(day: Date) {
    const d = serialize(day, false);
    return Boolean((minDate && d < minDate.slice(0, 10)) || (maxDate && d > maxDate.slice(0, 10)));
  }

  const selectedDay = value.slice(0, 10);
  const lowerTime = minDate && selectedDay === minDate.slice(0, 10) ? minDate.slice(11, 16) : "";
  const upperTime = maxDate && selectedDay === maxDate.slice(0, 10) ? maxDate.slice(11, 16) : "";


  return (
    <div className="dtp-root">
      {required ? (
        <input
          className="dtp-validation"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          required
          onChange={() => {}}
          onFocus={() => trigger.current?.focus()}
        />
      ) : null}
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          if (next) setMonth(selected ?? wallNow());
          setOpen(next);
        }}
      >
        <Popover.Anchor asChild>
          <div className="dtp-field input">
            <input
              type="text"
              className="dtp-input"
              aria-label={label}
              aria-invalid={invalid || Boolean(message) || undefined}
              placeholder={withTime ? "дд.мм.гггг чч:мм" : "дд.мм.гггг"}
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              onBlur={() => flushSync(commitManual)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitManual();
                } else if (e.key === "ArrowDown" && e.altKey) {
                  setMonth(selected ?? wallNow());
                  setOpen(true);
                }
              }}
              autoComplete="off"
            />
            <Popover.Trigger asChild>
              <button ref={trigger} type="button" className="dtp-icon-btn" aria-label={"Открыть календарь: " + label}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
              </button>
            </Popover.Trigger>
          </div>
        </Popover.Anchor>
        {invalid ? <div className="dtp-error" role="alert">{withTime ? "Введите дату и время: дд.мм.гггг чч:мм" : "Введите дату: дд.мм.гггг"}</div> : null}
        {!invalid && message ? <div className="dtp-error" role="alert">{message}</div> : null}
        <Popover.Portal>
          <Popover.Content className="dtp-popover" sideOffset={6} collisionPadding={8} align="start" aria-label={label} onOpenAutoFocus={(e) => e.preventDefault()}>
            <div className="dtp-calendar">
              <DayPicker
                mode="single"
                required
                locale={ru}
                weekStartsOn={1}
                selected={selected}
                today={wallNow()}
                disabled={isDisabledDay}
                onSelect={(day) => { if (day) selectDay(day); }}
                month={month}
                onMonthChange={setMonth}
                showOutsideDays
                modifiers={{ weekend: { dayOfWeek: [0, 6] } }}
                modifiersClassNames={{ weekend: "is-weekend" }}
                formatters={{ formatWeekdayName: (date) => ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][date.getDay()] }}
                labels={{ labelPrevious: () => "Предыдущий месяц", labelNext: () => "Следующий месяц" }}
              />
            </div>
            {withTime ? (
              <div className="dtp-time">
                <span className="dtp-time-label">Время</span>
                <TimeField value={time.getHours()} max={23} label="Часы" onChange={(n) => setTime("hours", n)} />
                <span className="dtp-time-sep" aria-hidden="true">:</span>
                <TimeField value={time.getMinutes()} max={59} label="Минуты" onChange={(n) => setTime("minutes", n)} />
              </div>
            ) : null}
            {withTime && (lowerTime || upperTime) ? (
              <div className="dtp-limits">
                {lowerTime && upperTime ? "Доступное время: с " + lowerTime + " до " + upperTime : lowerTime ? "Доступное время: не раньше " + lowerTime : "Доступное время: не позже " + upperTime}
              </div>
            ) : null}
            {!error && rangeError ? <div className="dtp-error">{rangeError}</div> : null}
            <div className="dtp-actions">
              <button type="button" className="dtp-btn" disabled={isDisabledDay(wallNow())} onClick={() => selectDay(wallNow())}>Сегодня</button>
              <button type="button" className="dtp-btn" onClick={() => onChange("")}>Очистить</button>
              <button type="button" className="dtp-btn dtp-btn--primary dtp-btn--ghost" onClick={() => setOpen(false)}>Готово</button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export function DateTimePicker(props: Props) {
  return <BasePicker {...props} withTime />;
}

export function DatePicker(props: Props) {
  return <BasePicker {...props} withTime={false} />;
}
