'use client';

import * as React from 'react';
import { AppSelect, type AppSelectOption } from './Select';

export type TimezoneSettingProps = {
  value: string;
  onChange: (timezone: string) => void;
  disabled?: boolean;
};

const RUSSIAN_ZONES: string[] = [
  'Europe/Saratov',
  'Europe/Moscow',
  'Europe/Kaliningrad',
  'Europe/Samara',
  'Asia/Yekaterinburg',
  'Asia/Omsk',
  'Asia/Novosibirsk',
  'Asia/Krasnoyarsk',
  'Asia/Irkutsk',
  'Asia/Yakutsk',
  'Asia/Vladivostok',
  'Asia/Magadan',
  'Asia/Kamchatka',
];

const RUSSIAN_CITIES: Record<string, string> = {
  'Europe/Kaliningrad': 'Калининград',
  'Europe/Moscow': 'Москва',
  'Europe/Saratov': 'Саратов',
  'Europe/Samara': 'Самара',
  'Europe/Volgograd': 'Волгоград',
  'Europe/Ulyanovsk': 'Ульяновск',
  'Europe/Astrakhan': 'Астрахань',
  'Europe/Kirov': 'Киров',
  'Asia/Yekaterinburg': 'Екатеринбург',
  'Asia/Omsk': 'Омск',
  'Asia/Novosibirsk': 'Новосибирск',
  'Asia/Barnaul': 'Барнаул',
  'Asia/Tomsk': 'Томск',
  'Asia/Novokuznetsk': 'Новокузнецк',
  'Asia/Krasnoyarsk': 'Красноярск',
  'Asia/Irkutsk': 'Иркутск',
  'Asia/Chita': 'Чита',
  'Asia/Yakutsk': 'Якутск',
  'Asia/Vladivostok': 'Владивосток',
  'Asia/Ust-Nera': 'Усть-Нера',
  'Asia/Magadan': 'Магадан',
  'Asia/Srednekolymsk': 'Среднеколымск',
  'Asia/Kamchatka': 'Петропавловск-Камчатский',
  'Asia/Anadyr': 'Анадырь',
};

const WORLD_CITIES: Record<string, { ru: string; en: string }> = {
  UTC: { ru: 'UTC', en: 'UTC' },
  'Europe/London': { ru: 'Лондон', en: 'London' },
  'Europe/Dublin': { ru: 'Дублин', en: 'Dublin' },
  'Europe/Lisbon': { ru: 'Лиссабон', en: 'Lisbon' },
  'Europe/Paris': { ru: 'Париж', en: 'Paris' },
  'Europe/Berlin': { ru: 'Берлин', en: 'Berlin' },
  'Europe/Madrid': { ru: 'Мадрид', en: 'Madrid' },
  'Europe/Rome': { ru: 'Рим', en: 'Rome' },
  'Europe/Vienna': { ru: 'Вена', en: 'Vienna' },
  'Europe/Prague': { ru: 'Прага', en: 'Prague' },
  'Europe/Warsaw': { ru: 'Варшава', en: 'Warsaw' },
  'Europe/Amsterdam': { ru: 'Амстердам', en: 'Amsterdam' },
  'Europe/Brussels': { ru: 'Брюссель', en: 'Brussels' },
  'Europe/Budapest': { ru: 'Будапешт', en: 'Budapest' },
  'Europe/Athens': { ru: 'Афины', en: 'Athens' },
  'Europe/Bucharest': { ru: 'Бухарест', en: 'Bucharest' },
  'Europe/Sofia': { ru: 'София', en: 'Sofia' },
  'Europe/Belgrade': { ru: 'Белград', en: 'Belgrade' },
  'Europe/Istanbul': { ru: 'Стамбул', en: 'Istanbul' },
  'Europe/Helsinki': { ru: 'Хельсинки', en: 'Helsinki' },
  'Europe/Riga': { ru: 'Рига', en: 'Riga' },
  'Europe/Tallinn': { ru: 'Таллин', en: 'Tallinn' },
  'Europe/Vilnius': { ru: 'Вильнюс', en: 'Vilnius' },
  'Europe/Kyiv': { ru: 'Киев', en: 'Kyiv' },
  'Europe/Minsk': { ru: 'Минск', en: 'Minsk' },
  'America/New_York': { ru: 'Нью-Йорк', en: 'New York' },
  'America/Chicago': { ru: 'Чикаго', en: 'Chicago' },
  'America/Denver': { ru: 'Денвер', en: 'Denver' },
  'America/Los_Angeles': { ru: 'Лос-Анджелес', en: 'Los Angeles' },
  'America/Toronto': { ru: 'Торонто', en: 'Toronto' },
  'America/Vancouver': { ru: 'Ванкувер', en: 'Vancouver' },
  'America/Mexico_City': { ru: 'Мехико', en: 'Mexico City' },
  'America/Sao_Paulo': { ru: 'Сан-Паулу', en: 'Sao Paulo' },
  'America/Buenos_Aires': { ru: 'Буэнос-Айрес', en: 'Buenos Aires' },
  'America/Santiago': { ru: 'Сантьяго', en: 'Santiago' },
  'Africa/Cairo': { ru: 'Каир', en: 'Cairo' },
  'Africa/Nairobi': { ru: 'Найроби', en: 'Nairobi' },
  'Africa/Johannesburg': { ru: 'Йоханнесбург', en: 'Johannesburg' },
  'Africa/Lagos': { ru: 'Лагос', en: 'Lagos' },
  'Asia/Dubai': { ru: 'Дубай', en: 'Dubai' },
  'Asia/Almaty': { ru: 'Алматы', en: 'Almaty' },
  'Asia/Tashkent': { ru: 'Ташкент', en: 'Tashkent' },
  'Asia/Tbilisi': { ru: 'Тбилиси', en: 'Tbilisi' },
  'Asia/Yerevan': { ru: 'Ереван', en: 'Yerevan' },
  'Asia/Baku': { ru: 'Баку', en: 'Baku' },
  'Asia/Tehran': { ru: 'Тегеран', en: 'Tehran' },
  'Asia/Karachi': { ru: 'Карачи', en: 'Karachi' },
  'Asia/Kolkata': { ru: 'Дели', en: 'Delhi' },
  'Asia/Calcutta': { ru: 'Дели', en: 'Delhi' },
  'Asia/Dhaka': { ru: 'Дакка', en: 'Dhaka' },
  'Asia/Bangkok': { ru: 'Бангкок', en: 'Bangkok' },
  'Asia/Singapore': { ru: 'Сингапур', en: 'Singapore' },
  'Asia/Shanghai': { ru: 'Шанхай', en: 'Shanghai' },
  'Asia/Hong_Kong': { ru: 'Гонконг', en: 'Hong Kong' },
  'Asia/Tokyo': { ru: 'Токио', en: 'Tokyo' },
  'Asia/Seoul': { ru: 'Сеул', en: 'Seoul' },
  'Australia/Sydney': { ru: 'Сидней', en: 'Sydney' },
  'Australia/Perth': { ru: 'Перт', en: 'Perth' },
  'Pacific/Auckland': { ru: 'Окленд', en: 'Auckland' },
  'Pacific/Honolulu': { ru: 'Гонолулу', en: 'Honolulu' },
};

function lastPart(zone: string): string {
  const parts = zone.split('/');
  return parts[parts.length - 1].replace(/_/g, ' ');
}

function cityName(zone: string): string {
  return RUSSIAN_CITIES[zone] ?? WORLD_CITIES[zone]?.ru ?? lastPart(zone);
}

function englishName(zone: string): string {
  if (WORLD_CITIES[zone]?.en) return WORLD_CITIES[zone].en;
  const parts = zone.split('/');
  return parts[parts.length - 1].replace(/_/g, ' ');
}

function offsetLabel(zone: string, date: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'longOffset',
    }).formatToParts(date);
    const part = formatted.find((p) => p.type === 'timeZoneName')?.value;
    if (!part || part === 'GMT') return 'UTC+0';
    const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?$/.exec(part);
    if (!match) return 'UTC+0';
    const sign = match[1] === '-' ? '\u2212' : '+';
    const hours = String(Number(match[2]));
    const minutes = match[3];
    return minutes && minutes !== '00' ? `UTC${sign}${hours}:${minutes}` : `UTC${sign}${hours}`;
  } catch {
    return 'UTC+0';
  }
}

function allZones(): string[] {
  try {
    const supported = (
      Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf?.('timeZone');
    if (Array.isArray(supported) && supported.length > 0) return supported;
  } catch {
    // ignore
  }
  return [];
}

function buildOptions(selectedValue: string): AppSelectOption[] {
  const now = new Date();
  const seen = new Set<string>();
  const result: AppSelectOption[] = [];

  const add = (zone: string, group?: string) => {
    if (!zone || seen.has(zone)) return;
    seen.add(zone);
    const city = cityName(zone);
    const label = `${city} (${offsetLabel(zone, now)})`;
    const keywords = [zone, englishName(zone)].filter(Boolean).join(' ');
    result.push({ value: zone, label, keywords, group });
  };

  for (const zone of RUSSIAN_ZONES) add(zone, 'Россия');

  const supported = allZones();
  const others: string[] = [];
  for (const zone of supported) {
    if (RUSSIAN_ZONES.includes(zone)) continue;
    others.push(zone);
  }
  for (const zone of ['UTC', selectedValue]) {
    if (zone && !RUSSIAN_ZONES.includes(zone) && !others.includes(zone)) {
      others.push(zone);
    }
  }
  others.sort((a, b) => a.localeCompare(b, 'en'));

  for (const zone of others) add(zone, 'Другие часовые пояса');

  return result;
}

export function TimezoneSetting({ value, onChange, disabled }: TimezoneSettingProps) {
  const options = React.useMemo(() => buildOptions(value), [value]);

  return (
    <div className="field">
      <span>Часовой пояс</span>
      <AppSelect
        searchable
        aria-label="Часовой пояс"
        value={value}
        onValueChange={onChange}
        options={options}
        className={disabled ? 'appselect-disabled' : undefined}
      />
      <div className="muted">
        <small>В этом часовом поясе отображаются и вводятся все даты и время.</small>
      </div>
    </div>
  );
}

export default TimezoneSetting;
