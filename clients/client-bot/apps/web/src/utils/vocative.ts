/** Ukrainian vocative only when the ending is unambiguous. Otherwise the name stays as written. */
export function ukrainianVocative(name: string): string {
  const clean = name.trim().split(/\s+/)[0] ?? '';
  if (!clean || !/^[А-ЯІЇЄҐ][а-яіїєґʼ']{1,}$/u.test(clean)) return clean;

  if (/(ій|ий)$/u.test(clean)) return clean.slice(0, -1) + 'ю';
  if (/ь$/u.test(clean)) return clean.slice(0, -1) + 'ю';
  if (/[аеєиіоуюя]г$/u.test(clean)) return clean.slice(0, -1) + 'же';
  if (/к$/u.test(clean)) return clean + 'у';
  if (/х$/u.test(clean)) return clean + 'у';
  if (/[бвдзлмнпрстфцчшщ]$/u.test(clean)) return clean + 'е';

  const softO: Record<string, string> = {
    Петро: 'Петре',
    Павло: 'Павле',
    Дмитро: 'Дмитре',
    Михайло: 'Михайле',
    Данило: 'Даниле',
    Кирило: 'Кириле',
    Микола: 'Миколо',
  };
  if (softO[clean]) return softO[clean];

  return clean;
}
