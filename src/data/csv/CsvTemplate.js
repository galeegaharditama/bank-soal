import { CSV_COLUMNS } from './QuestionCsv.js';

/**
 * Template for bulk entry. Comma separated like the sheet exports, analysed by QuestionCsv.js.
 * Every example row is a draft (aktif = tidak), so importing the file by mistake cannot publish
 * them. The last two rows share one story: same cerita text with urutan 1 and 2.
 */
const HEADER = CSV_COLUMNS.join(',');

const EXAMPLE_ROWS = [
  'Matematika,3,Pecahan,,,pg,"1/2 + 1/2 = ...",,1,2,1/4,3/4,A,"Dua setengah digabung menjadi satu.",tidak',
  'IPA,3,Wujud Benda,,,isian,"Es yang dipanaskan akan ...",,,,,,mencair|melebur,"Es berubah dari padat menjadi cair.",tidak',
  'IPA,3,Wujud Benda,"Es yang dipanaskan mencair. Air yang didinginkan membeku.",1,isian,"Perubahan wujud es menjadi air disebut ...",,,,,,mencair,"Es berubah dari padat menjadi cair.",tidak',
  'IPA,3,Wujud Benda,"Es yang dipanaskan mencair. Air yang didinginkan membeku.",2,isian,"Perubahan wujud air menjadi es disebut ...",,,,,,membeku,"Air berubah dari cair menjadi padat.",tidak',
];

export const TEMPLATE_FILE_NAME = 'template-soal.csv';

export function buildTemplateCsv() {
  return `${[HEADER, ...EXAMPLE_ROWS].join('\n')}\n`;
}
