import assert from 'node:assert/strict';
import {
  blockSummary,
  blocksFromQuestions,
  emptyBlock,
  moveBlock,
  questionFor,
  storyStatus,
  validateWorkspace,
} from './storyWorkspace.js';

const form = { subject: 's1', grade: '3', chapter: '', body: 'Cerita pendek.', active: true };
const validBlock = (key = 'b1', overrides = {}) => ({
  ...emptyBlock(key),
  prompt: 'Soal?',
  optionA: '1',
  optionB: '2',
  answer: 'B',
  explanation: 'Karena dua.',
  ...overrides,
});

// Members load in story order with their existing fields and image path.
const blocks = blocksFromQuestions([
  { id: 'q2', storyPosition: 2, type: 'isian', prompt: 'Kedua', answer: '8', imagePath: null },
  { id: 'q1', storyPosition: 1, type: 'pg', prompt: 'Pertama', optionA: '12', optionB: '7', answer: 'B', explanation: 'Tujuh.' },
]);
assert.deepEqual(blocks.map((block) => block.id), ['q1', 'q2']);
assert.equal(blocks[0].key, 'q1');
assert.equal(blocks[0].optionB, '7');
assert.equal(blocks[1].answer, '8');

// Moving swaps neighbours and leaves out-of-range moves alone.
const moved = moveBlock(blocks, 0, 1);
assert.deepEqual(moved.map((block) => block.id), ['q2', 'q1']);
assert.equal(moveBlock(blocks, 0, -1), blocks, 'first block cannot move up');
assert.equal(moveBlock(blocks, 1, 1), blocks, 'last block cannot move down');

// Status comes from the members: all active, all draft, mixed, or no members.
assert.equal(storyStatus([]), 'empty');
assert.equal(storyStatus([{ active: true }, { active: true }]), 'active');
assert.equal(storyStatus([{ active: false }, { active: false }]), 'draft');
assert.equal(storyStatus([{ active: true }, { active: false }]), 'mixed');

// Summaries show the answer key without opening the block.
assert.equal(blockSummary(validBlock()), 'Pilihan ganda · Kunci B');
assert.equal(blockSummary(validBlock('b2', { type: 'isian', answer: '' })), 'Isian · Kunci belum diisi');
assert.equal(blockSummary({ ...emptyBlock('b3'), answer: '' }), 'Pilihan ganda · Kunci belum dipilih');

// Active story with a complete question passes.
const ok = validateWorkspace({ form, blocks: [validBlock()] });
assert.deepEqual(ok.errors, []);
assert.equal(ok.entries.length, 1);
assert.equal(ok.story.body, 'Cerita pendek.');

// Missing classification or story text is reported on the story, not a block.
const storyErrors = validateWorkspace({
  form: { ...form, subject: '', body: '   ', active: false },
  blocks: [validBlock()],
}).errors;
assert.deepEqual(storyErrors.map((error) => error.blockKey), [null, null]);

// Active multiple choice needs a marked key, and the message talks about the radio control.
const noKey = validateWorkspace({ form, blocks: [validBlock('b1', { answer: '' })] }).errors;
assert.ok(noKey.some((error) => error.blockKey === 'b1' && error.message.includes('kunci jawaban')));

// A marked option still needs its text.
const emptyOption = validateWorkspace({ form, blocks: [validBlock('b1', { optionB: '' })] }).errors;
assert.ok(emptyOption.some((error) => error.blockKey === 'b1' && error.message === 'Opsi B belum diisi.'));

// Draft stories allow incomplete questions but still need one filled question.
const draftForm = { ...form, active: false };
const draftOk = validateWorkspace({
  form: draftForm,
  blocks: [validBlock('q1', { id: 'q1', prompt: '', optionA: '', answer: '', explanation: '' })],
});
assert.deepEqual(draftOk.errors, [], 'saved draft member stays and is not validated');
assert.equal(draftOk.entries.length, 1, 'saved member is kept in entries');
const draftEmpty = validateWorkspace({ form: draftForm, blocks: [emptyBlock('b1')] });
assert.ok(draftEmpty.errors.some((error) => error.message === 'Isi minimal satu pertanyaan.'));

// Positions are compacted over entries and storyId follows the edit target.
const editBlocks = [validBlock('b1'), emptyBlock('b2'), validBlock('b3')];
const editCheck = validateWorkspace({ form: draftForm, blocks: editBlocks, storyId: 'story-1' });
assert.equal(editCheck.entries.length, 2);
assert.equal(questionFor(editCheck.entries[1], { form: draftForm, storyId: 'story-1', position: 2 }).storyPosition, 2);
assert.equal(questionFor(editCheck.entries[0], { form, storyId: 'story-1', position: 1 }).storyId, 'story-1');

console.log('Story workspace checks passed.');
