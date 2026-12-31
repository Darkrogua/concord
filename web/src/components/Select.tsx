'use client';

import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';

export type AppSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type AppSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: AppSelectOption[];
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  'aria-label'?: string;
};

const EMPTY_SENTINEL = '__appselect_empty__';

function encode(v: string): string {
  return v === '' ? EMPTY_SENTINEL : v;
}

function decode(v: string): string {
  return v === EMPTY_SENTINEL ? '' : v;
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function Check({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function AppSelect({
  value,
  onValueChange,
  options,
  className,
  style,
  id,
  'aria-label': ariaLabel,
}: AppSelectProps) {
  const selected = options.find((o) => o.value === value);
  const hasEmpty = options.some((o) => o.value === '');
  const placeholder = hasEmpty ? undefined : 'Выберите значение';

  return (
    <div className={['appselect-root', className].filter(Boolean).join(' ')} style={style}>
      <SelectPrimitive.Root
        value={selected ? encode(selected.value) : undefined}
        onValueChange={(next) => onValueChange(decode(next))}
      >
        <SelectPrimitive.Trigger
          id={id}
          className="appselect-trigger"
          aria-label={ariaLabel}
        >
          <span className="appselect-value" data-placeholder={!selected ? 'true' : undefined}>
            {selected ? selected.label : placeholder}
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="appselect-chevron" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            className="appselect-content"
            position="popper"
            sideOffset={6}
            collisionPadding={8}
            align="start"
          >
            <SelectPrimitive.Viewport className="appselect-viewport">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value === '' ? EMPTY_SENTINEL : opt.value}
                  value={encode(opt.value)}
                  disabled={opt.disabled}
                  className="appselect-item"
                >
                  <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="appselect-indicator">
                    <Check />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}

export default AppSelect;
