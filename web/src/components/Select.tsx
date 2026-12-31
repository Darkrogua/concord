'use client';

import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import * as PopoverPrimitive from '@radix-ui/react-popover';

export type AppSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
  keywords?: string;
  group?: string;
};

export type AppSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: AppSelectOption[];
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  'aria-label'?: string;
  searchable?: boolean;
};

const EMPTY_SENTINEL = '__appselect_empty__';

function encode(v: string): string {
  return v === '' ? EMPTY_SENTINEL : v;
}

function decode(v: string): string {
  return v === EMPTY_SENTINEL ? '' : v;
}

function optionKey(opt: AppSelectOption): string {
  return opt.value === '' ? EMPTY_SENTINEL : opt.value;
}

function matchesQuery(opt: AppSelectOption, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = [opt.label, opt.value, opt.keywords ?? '']
    .join(' ')
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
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

function SearchableSelect({
  value,
  onValueChange,
  options,
  className,
  style,
  id,
  ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: AppSelectOption[];
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [highlighted, setHighlighted] = React.useState(-1);

  const selected = options.find((o) => o.value === value);
  const hasEmpty = options.some((o) => o.value === '');
  const placeholder = hasEmpty ? undefined : 'Выберите значение';

  const filtered = React.useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter((opt) => matchesQuery(opt, terms));
  }, [options, query]);

  const listRef = React.useRef<HTMLDivElement | null>(null);
  const searchRef = React.useRef<HTMLInputElement | null>(null);

  const focusOption = React.useCallback((index: number) => {
    const node = listRef.current;
    if (!node) return;
    const items = node.querySelectorAll<HTMLElement>('[role="option"]:not([disabled])');
    items[index]?.scrollIntoView({ block: 'nearest' });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const selectedIndex = filtered.findIndex((o) => o.value === value);
    const firstEnabled = filtered.findIndex((o) => !o.disabled);
    setHighlighted(selectedIndex >= 0 && !filtered[selectedIndex]?.disabled ? selectedIndex : firstEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  React.useEffect(() => {
    setHighlighted((prev) => {
      if (filtered.length === 0) return -1;
      if (prev < 0 || prev >= filtered.length) {
        const firstEnabled = filtered.findIndex((o) => !o.disabled);
        return firstEnabled;
      }
      return prev;
    });
  }, [filtered]);

  const moveHighlight = (direction: 1 | -1) => {
    if (filtered.length === 0) return;
    let next = highlighted;
    for (let i = 0; i < filtered.length; i += 1) {
      next = (next + direction + filtered.length) % filtered.length;
      if (!filtered[next]?.disabled) {
        setHighlighted(next);
        focusOption(next);
        return;
      }
    }
  };

  const selectOption = (opt: AppSelectOption | undefined) => {
    if (!opt || opt.disabled) return;
    onValueChange(opt.value);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      selectOption(filtered[highlighted]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery('');
      setHighlighted(-1);
    }
  };

  const activeOptionId =
    highlighted >= 0 && filtered[highlighted] ? `appselect-option-${highlighted}` : undefined;

  return (
    <div className={['appselect-root', className].filter(Boolean).join(' ')} style={style}>
      <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange} modal={false}>
        <PopoverPrimitive.Trigger asChild>
          <button
            type="button"
            id={id}
            className="appselect-trigger"
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
          >
            <span className="appselect-value" data-placeholder={!selected ? 'true' : undefined}>
              {selected ? selected.label : placeholder}
            </span>
            <ChevronDown className="appselect-chevron" />
          </button>
        </PopoverPrimitive.Trigger>

        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            className="appselect-content appselect-search-content"
            sideOffset={6}
            collisionPadding={8}
            align="start"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              searchRef.current?.focus();
            }}
            onInteractOutside={(event) => {
              const target = event.target as HTMLElement | null;
              if (target && target.closest('.appselect-search')) return;
            }}
          >
            <div className="appselect-search-wrap">
              <input
                type="text"
                className="appselect-search"
                aria-label="Поиск"
                placeholder="Поиск"
                value={query}
                ref={searchRef}
                autoComplete="off"
                spellCheck={false}
                aria-controls="appselect-listbox"
                aria-activedescendant={activeOptionId}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setHighlighted(0);
                }}
                onKeyDown={handleKeyDown}
              />
            </div>

            <div
              id="appselect-listbox"
              ref={listRef}
              role="listbox"
              aria-label={ariaLabel}
              className="appselect-viewport"
            >
              {filtered.length === 0 ? (
                <div className="appselect-empty">Ничего не найдено</div>
              ) : (
                filtered.map((opt, index) => {
                  const prev = index > 0 ? filtered[index - 1] : undefined;
                  const showGroup = Boolean(opt.group) && opt.group !== prev?.group;
                  const isSelected = opt.value === value;
                  const isHighlighted = index === highlighted;
                  return (
                    <React.Fragment key={optionKey(opt)}>
                      {showGroup ? <div className="appselect-group">{opt.group}</div> : null}
                      <button
                        type="button"
                        id={`appselect-option-${index}`}
                        role="option"
                        className="appselect-item"
                        aria-selected={isSelected}
                        data-state={isSelected ? 'checked' : 'unchecked'}
                        data-highlighted={isHighlighted ? 'true' : undefined}
                        disabled={opt.disabled}
                        onMouseEnter={() => {
                          if (!opt.disabled) setHighlighted(index);
                        }}
                        onMouseDown={(event) => {
                          event.preventDefault();
                        }}
                        onClick={() => selectOption(opt)}
                      >
                        <span className="appselect-item-text">{opt.label}</span>
                        {isSelected ? (
                          <span className="appselect-indicator">
                            <Check />
                          </span>
                        ) : null}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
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
  searchable,
}: AppSelectProps) {
  if (searchable) {
    return (
      <SearchableSelect
        value={value}
        onValueChange={onValueChange}
        options={options}
        className={className}
        style={style}
        id={id}
        ariaLabel={ariaLabel}
      />
    );
  }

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
