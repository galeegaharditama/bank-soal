import assert from 'node:assert/strict';
import { parseCsv } from './CsvParser.js';
import { rowsToQuestions, questionsToCsv, groupStoryRows } from './QuestionCsv.js';
import { createQuestion } from '../../domain/model/question/Question.js';
import { buildTemplateCsv } from './CsvTemplate.js';

assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""\n'), [
  ['a', 'b'],
  ['x, y', 'say "hi"'],
]);

assert.deepEqual(parseCsv('mapel;kelas\nMatematika;3'), [
  ['mapel', 'kelas'],
  ['Matematika', '3'],
], 'semicolon export from Excel is detected');

assert.deepEqual(parseCsv('a,b\n"baris\nbaru",c'), [
  ['a', 'b'],
  ['baris\nbaru', 'c'],
], 'newline inside quotes stays in the field');

const HEADER =
  'mapel,kelas,bab,tipe,soal,gambar,opsi_a,opsi_b,opsi_c,opsi_d,jawaban,pembahasan,aktif';

const csv = [
  HEADER,
  'Matematika,3,Pecahan,pg,1/2 + 1/2 = ?,,1,2,,,A,Setengah tambah setengah jadi satu,tidak',
  'Matematika,3,Pecahan,pg,2/4 + 2/4 = ?,,1,2,,,A,Sama-sama seperempat jadi satu,ya',
  'IPA,3,Benda,esai,Sebutkan wujud air,,air,es,,,,Pembahasan,tidak',
  'IPA,3,Benda,isian,Sebutkan wujud air,,air,es,,,mencair,,ya',
  '',
].join('\n');

const { questions, rejected } = rowsToQuestions(csv);

assert.equal(questions.length, 2, 'two rows are ready, blank line ignored');
assert.equal(rejected.length, 2, 'two rows are rejected');
assert.deepEqual(rejected.map((entry) => entry.line), [4, 5]);
assert.match(rejected[0].errors[0], /Tipe tidak dikenal/);
assert.match(rejected[1].errors.join(' '), /Pembahasan wajib/);

assert.equal(questions[0].active, false, 'aktif = tidak stays a draft');
assert.equal(questions[1].active, true, 'aktif = ya publishes');
assert.equal(questions[1].grade, 3, 'kelas is a number');
assert.equal(questions[0].imagePath, null, 'empty gambar becomes null');

const withoutActive = rowsToQuestions(
  'mapel,kelas,tipe,soal,jawaban,pembahasan\nMatematika,3,isian,Soal?,Jawaban,Pembahasan'
);
assert.equal(withoutActive.questions[0].active, true, 'no aktif column means published');

const aliasHeaders = rowsToQuestions(
  ' Mata Pelajaran ,Kelas,Type,Prompt,Answer,Explanation\nIPA,4,isian,Apa itu hujan?,Titik air,Penjelasan'
);
assert.equal(aliasHeaders.questions.length, 1, 'header aliases are accepted');
assert.equal(aliasHeaders.questions[0].subject, 'IPA');
assert.equal(aliasHeaders.questions[0].type, 'isian');

assert.throws(() => rowsToQuestions('kelas,soal\n3,Halo'), /Kolom wajib tidak ditemukan: mapel/);

// The downloadable template must import as it is, including one two-question story.
const template = rowsToQuestions(buildTemplateCsv());
assert.equal(template.questions.length, 4, 'template carries four example rows');
assert.equal(template.rejected.length, 0, 'template rows are valid');
assert.deepEqual(template.questions.map((question) => question.type), ['pg', 'isian', 'isian', 'isian']);
assert.ok(
  template.questions.every((question) => question.active === false),
  'examples stay drafts so a mistaken import cannot publish them'
);
const templateStories = groupStoryRows(template.questions);
assert.equal(templateStories.length, 1, 'two template rows share one story');
assert.deepEqual(templateStories[0].questions.map((question) => question.storyPosition), [1, 2]);

// Export must survive this same importer untouched: comma, quote, newline, draft, alternatives.
const exported = questionsToCsv([
  createQuestion({
    subject: 'Matematika', grade: 3, chapter: 'Pecahan', type: 'pg',
    prompt: 'A, B "kutip" dan\nbaris baru', optionA: '1', optionB: '2',
    answer: 'A', explanation: 'Pembahasan', active: true,
  }),
  createQuestion({
    subject: 'Bahasa Jawa', grade: 1, type: 'isian',
    prompt: 'Mripat kanggo ...', answer: 'ndeleng|ningali', explanation: 'Pembahasan', active: false,
  }),
]);

assert.equal(
  exported.replace(/^\uFEFF/, '').split('\r\n')[0],
  '"mapel";"kelas";"bab";"cerita";"urutan";"tipe";"soal";"gambar";"opsi_a";"opsi_b";"opsi_c";"opsi_d";"jawaban";"pembahasan";"aktif"'
);

const roundTrip = rowsToQuestions(exported);
assert.equal(roundTrip.questions.length, 2, 'export can be imported back');
assert.equal(roundTrip.rejected.length, 0, 'exported rows are valid');
assert.equal(roundTrip.questions[0].prompt, 'A, B "kutip" dan\nbaris baru');
assert.equal(roundTrip.questions[0].grade, 3, 'kelas survives as a number');
assert.equal(roundTrip.questions[1].answer, 'ndeleng|ningali');
assert.equal(roundTrip.questions[1].chapter, null, 'empty bab becomes null');
assert.equal(roundTrip.questions[1].active, false, 'draft stays a draft');

// Story members export their shared text and order; standalone rows leave both blank.
const storyExport = questionsToCsv([
  createQuestion({
    subject: 'Matematika', grade: 3, chapter: 'Pecahan', type: 'isian',
    prompt: 'Berapa sisanya?', answer: '8', explanation: 'Dua belas kurang empat.',
    active: true, storyBody: 'Bu Sari punya 12 kue.', storyPosition: 2,
  }),
  createQuestion({
    subject: 'Matematika', grade: 3, chapter: 'Pecahan', type: 'isian',
    prompt: 'Soal lepas', answer: '1', explanation: 'Pembahasan.', active: false,
  }),
]);
const exportedRows = storyExport.replace(/^\uFEFF/, '').split('\r\n');
assert.match(exportedRows[1], /"Bu Sari punya 12 kue\.";"2";"isian"/);
assert.match(exportedRows[2], /"Pecahan";"";"";"isian"/, 'standalone row has empty story columns');

const storyRoundTrip = rowsToQuestions(storyExport);
assert.equal(storyRoundTrip.rejected.length, 0, 'story export re-imports');
assert.equal(storyRoundTrip.questions[0].storyBody, 'Bu Sari punya 12 kue.');
assert.equal(storyRoundTrip.questions[0].storyPosition, 2);
assert.equal(storyRoundTrip.questions[1].storyBody, null);
assert.equal(storyRoundTrip.questions[1].storyPosition, null);

// Rows with the same mapel + kelas + bab + story text become one story, ordered by urutan.
const groupedSource = rowsToQuestions([
  'mapel,kelas,bab,cerita,urutan,tipe,soal,jawaban,pembahasan,aktif',
  'Matematika,3,Pecahan,"Kisah kancil.",2,isian,Soal dua,2,Dua.,ya',
  'matematika,3,pecahan,"kisah kancil.",1,isian,Soal satu,1,Satu.,ya',
  'Matematika,3,Pecahan,Kisah lain.,1,isian,Soal lain,3,Tiga.,ya',
  'Matematika,3,Bilangan,"Kisah kancil.",1,isian,Soal bab lain,4,Empat.,tidak',
  'Matematika,3,Pecahan,,,isian,Soal lepas,5,Lima.,ya',
].join('\n'));
assert.equal(groupedSource.rejected.length, 0);
const groups = groupStoryRows(groupedSource.questions);
assert.equal(groups.length, 3, 'same text in another bab is a separate story');
const kancil = groups.find((group) => group.body.toLowerCase() === 'kisah kancil.' && group.questions.length === 2);
assert.ok(kancil, 'same story is grouped case-insensitively');
assert.deepEqual(kancil.questions.map((question) => question.prompt), ['Soal satu', 'Soal dua']);
assert.equal(groupedSource.questions.filter((question) => !question.storyBody).length, 1);

// Story rows need both cerita and a valid urutan, also for drafts.
const brokenStories = rowsToQuestions([
  'mapel,kelas,bab,cerita,urutan,tipe,soal,jawaban,pembahasan,aktif',
  'Matematika,3,,Cerita.,,isian,Soal,1,Pembahasan,ya',
  'Matematika,3,,,1,isian,Soal,1,Pembahasan,ya',
  'Matematika,3,,Cerita.,0,isian,Soal,1,Pembahasan,ya',
  'Matematika,3,,Cerita.,1.5,isian,Soal,1,Pembahasan,ya',
  'Matematika,,,Cerita.,1,isian,Soal,1,Pembahasan,tidak',
].join('\n'));
assert.equal(brokenStories.questions.length, 0);
assert.equal(brokenStories.rejected.length, 5);
assert.deepEqual(brokenStories.rejected.map((entry) => entry.line), [2, 3, 4, 5, 6]);
assert.match(brokenStories.rejected[0].errors.join(' '), /Urutan wajib diisi/);
assert.match(brokenStories.rejected[1].errors.join(' '), /Cerita wajib diisi/);
assert.match(brokenStories.rejected[2].errors.join(' '), /Urutan harus bilangan bulat/);
assert.match(brokenStories.rejected[3].errors.join(' '), /Urutan harus bilangan bulat/);
assert.match(brokenStories.rejected[4].errors.join(' '), /Kelas harus 1 sampai 6 untuk soal cerita/);

console.log('CSV import checks passed.');
