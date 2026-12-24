// The parts of a component that can be changed on their own. Used by the server and in the browser.
// shadcn/ui marks its parts with data-slot, so a part is named after it, plus the variant: "dialog-title", "button:outline".

/** Parts of the libraries below shadcn/ui, which have no data-slot. The first match wins. */
const EXTRA = {
  'calendar-selected-day': '[data-slot="calendar"] [data-day][data-selected-single="true"]',
  'calendar-today': '[data-slot="calendar"] [data-today="true"] [data-day]:not([data-selected-single="true"])',
  'calendar-outside-day': '[data-slot="calendar"] [data-outside="true"] [data-day]:not([data-selected-single="true"])',
  'calendar-day': '[data-slot="calendar"] [data-day]:not([data-selected-single="true"], [data-today="true"] *, [data-outside="true"] *)',
  'calendar-weekday': '[data-slot="calendar"] .rdp-weekday',
  'calendar-arrow': '[data-slot="calendar"] :is(.rdp-button_previous, .rdp-button_next)',
  'calendar-month': '[data-slot="calendar"] .rdp-caption_label',
  'toast-title': '[data-sonner-toast] [data-title]',
  'toast-description': '[data-sonner-toast] [data-description]',
  'toast-button': '[data-sonner-toast] [data-button]',
  toast: '[data-sonner-toast]',
};
// Some components show this variant only as a class, on themselves or around the part.
const DESTRUCTIVE = '.text-destructive, .text-destructive *';
const KEY = /^([a-z][a-z0-9-]*)(?::([a-z0-9-]+))?$/;

export const isPart = (key) => KEY.test(key);

export function partSelector(key) {
  if (Object.hasOwn(EXTRA, key)) return EXTRA[key];
  const [, slot, variant] = key.match(KEY);
  const part = `[data-slot="${slot}"]`;
  if (!variant) return `${part}:not([data-variant], ${DESTRUCTIVE})`;
  return variant === 'destructive' ? `${part}:is([data-variant="destructive"], :not([data-variant]):is(${DESTRUCTIVE}))` : `${part}[data-variant="${variant}"]`;
}

/** The part an element belongs to, as { key, element }, or null. */
export function partAt(target) {
  for (let element = target; element; element = element.parentElement) {
    const extra = Object.keys(EXTRA).find((key) => element.matches(EXTRA[key]));
    if (extra) return { key: extra, element };
    const { slot } = element.dataset ?? {};
    if (!slot) continue;
    const variant = element.dataset.variant ?? (element.matches(DESTRUCTIVE) ? 'destructive' : '');
    const key = variant ? `${slot}:${variant}` : slot;
    if (isPart(key)) return { key, element };
  }
  return null;
}
