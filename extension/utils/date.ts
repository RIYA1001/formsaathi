export function reviewedDate(input: string, format?: string): string {
  if (!format) return '';
  const text = input.trim().toLowerCase().replace(/[०-९૦-૯]/gu, c =>
    String(c.charCodeAt(0) - (c >= '૦' ? 0xae6 : 0x966))).replace(/[।.]$/, '');
  let year: string, month: string, day: string;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) { year = iso[1]!; month = iso[2]!; day = iso[3]!; }
  else if (/^[\d./-]+$/.test(text)) {
    const separator = format.match(/[-./]/)?.[0];
    if (!separator) return '';
    const values = text.split(separator);
    if (values.length !== 3) return '';
    const fields = Object.fromEntries(format.split(separator).map((key,i)=>[key,values[i]]));
    year = fields.YYYY!; month = fields.MM!; day = fields.DD!;
    if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month)) return '';
  } else {
    const ordered = text.replace(/^(\d{4})\s+(\S+)\s+(\d{1,2})$/, '$3 $2 $1');
    const parts = /^(\d{1,2})\s+([^\s]+)\s+(\d{4})$/u.exec(ordered);
    if (!parts) return '';
    const months = ['january जनवरी જાન્યુઆરી','february फरवरी फ़रवरी ફેબ્રુઆરી','march मार्च માર્ચ','april अप्रैल એપ્રિલ','may मई મે','june जून જૂન','july जुलाई જુલાઈ','august अगस्त ઓગસ્ટ','september सितंबर सितम्बर સપ્ટેમ્બર','october अक्टूबर ઑક્ટોબર ઓક્ટોબર','november नवंबर નવેમ્બર','december दिसंबर ડિસેમ્બર'];
    day = parts[1]!; year = parts[3]!;
    month = String(1 + months.findIndex(names => names.split(' ').includes(parts[2]!)));
  }
  const value = year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
  const date = new Date(value+'T00:00:00Z');
  return year !== '0000' && Number.isFinite(date.getTime()) && date.toISOString().startsWith(value+'T')
    ? format.replace('YYYY',year).replace('MM',month.padStart(2,'0')).replace('DD',day.padStart(2,'0')) : '';
}
