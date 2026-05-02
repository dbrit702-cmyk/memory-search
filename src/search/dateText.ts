// Generates searchable date text from a timestamp
// Users can search "april", "2026", "thursday", "4/30" etc.
export function buildDateText(timestampMs: number): string {
  const date = new Date(timestampMs);

  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed
  const day = date.getDate();

  const monthNames = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ];
  const monthShort = [
    'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
  ];
  const dayNames = [
    'sunday', 'monday', 'tuesday', 'wednesday',
    'thursday', 'friday', 'saturday',
  ];

  const monthName = monthNames[month];
  const monthAbbr = monthShort[month];
  const dayName = dayNames[date.getDay()];
  const monthNum = month + 1;
  const paddedMonth = String(monthNum).padStart(2, '0');
  const paddedDay = String(day).padStart(2, '0');

  return [
    String(year),
    monthName,
    monthAbbr,
    String(day),
    dayName,
    `${monthName} ${day}`,
    `${monthAbbr} ${day}`,
    `${monthName} ${day} ${year}`,
    `${monthAbbr} ${day} ${year}`,
    `${monthNum}/${day}`,
    `${paddedMonth}/${paddedDay}`,
    `${monthNum}/${day}/${year}`,
    `${paddedMonth}/${paddedDay}/${year}`,
    `${year}-${paddedMonth}-${paddedDay}`,
  ].join(' ');
}