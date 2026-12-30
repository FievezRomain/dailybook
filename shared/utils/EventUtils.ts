type EventColors = {
  accent: string;
  tertiary: string;
  primary: string;
  text: string;
  neutral: string;
  error: string;
  quaternary: string;
  onSurface: string;
};

export function getEventTypeDot(eventType: string, colors: EventColors): { color: string } {
  const colorsByType = new Map([
    ['balade', colors.accent], ['entrainement', colors.tertiary], ['concours', colors.primary],
    ['rdv', colors.text], ['soins', colors.neutral], ['autre', colors.error], ['depense', colors.quaternary],
  ]);
  return { color: colorsByType.get(eventType) ?? colors.onSurface };
}

export function convertDateToText(date: string): string {
  const dateObject = new Date(date);
  if (isNaN(dateObject.getTime())) return 'Date invalide';
  const text = dateObject.toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function buildMarkedDates(
  events: Array<{ dateevent: string; eventtype: string }>,
  selectedDate: string,
  colors: EventColors,
  isInit: boolean,
): Record<string, unknown> {
  const newMark = (selected: boolean, dots: { color: string }[]) => ({
    selected, disableTouchEvent: false, selectedColor: colors.accent, selectedTextColor: 'white', dots,
  });
  const marks = new Map<string, ReturnType<typeof newMark>>();
  for (const item of events) {
    const dot = getEventTypeDot(item.eventtype, colors);
    const mark = marks.get(item.dateevent);
    if (mark) {
      if (!mark.dots.some((existing) => existing.color === dot.color)) mark.dots.push(dot);
    } else {
      marks.set(item.dateevent, newMark(false, [dot]));
    }
  }
  if (isInit) {
    const mark = marks.get(selectedDate);
    if (mark) mark.selected = true;
    else marks.set(selectedDate, newMark(true, []));
  }
  return Object.fromEntries(marks);
}
