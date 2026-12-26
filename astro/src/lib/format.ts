import { localeInfo, type Locale } from '../i18n/locales';

// Prices stay in BRL in every Locale; only the number format follows the Locale.
const formatters = (locale: Locale) => {
  const tag = localeInfo[locale].htmlLang;
  return {
    withCents: new Intl.NumberFormat(tag, { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }),
    whole: new Intl.NumberFormat(tag, { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }),
    longDate: new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    percent: new Intl.NumberFormat(tag, { style: 'percent', maximumFractionDigits: 2 }),
  };
};
const cache = new Map<Locale, ReturnType<typeof formatters>>();
const format = (locale: Locale) => {
  if (!cache.has(locale)) cache.set(locale, formatters(locale));
  return cache.get(locale)!;
};

/** pt: 4 de maio de 2022. en: May 4, 2022. */
export const dateLong = (date: Date, locale: Locale) => format(locale).longDate.format(date);

/** pt: R$ 64 for whole values, R$ 28,33 otherwise. en: R$64, R$28.33. */
export function brl(value: number, locale: Locale) {
  const rounded = Math.round(value * 100) / 100;
  const { whole, withCents } = format(locale);
  return (Number.isInteger(rounded) ? whole : withCents).format(rounded);
}

/** pt: 0,1%. en: 0.1%. */
export const percent = (ratio: number, locale: Locale) => format(locale).percent.format(ratio);
