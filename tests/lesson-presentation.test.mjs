import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { makeLessonPresentation, slideLines } from '../lib/lesson-presentation.ts';
import { mediaSourceUrl } from '../lib/presentation-media.ts';

test('blank lesson text is flagged for teacher completion', () => {
  assert.deepEqual(slideLines('  '), ['교사 보완 필요']);
});

test('the presentation preserves an eight-row, five-column record table and separates labelled explanations', async () => {
  const columns = Array.from({ length: 5 }, (_, i) => `${i + 1}${'관'.repeat(59)}`);
  const ppt = makeLessonPresentation({
    title: '편집한 수업 제목',
    standardCode: '[9과01-01]',
    standardText: '공식 기준 검증 문구',
    lesson: { lesson: 2, total: 3 },
    appearance: 'nature',
    materials: { diagram: 'comparison' },
    plannedMinutes: 45,
    teacherNotes: '교사용 메모',
    draft: {
      objective: '편집한 목표', concepts: '', investigationQuestion: '어떻게 관찰할까요?\n정답: 도입 노트 전용', investigation: '',
      record: '관찰한 값만 기록', explanation: '무엇을 비교할까요?\n해설: 비교 기준을 확인합니다.',
      application: '', assessment: '', materialsAndSafety: '', alignment: '',
      phases: [
        { activity: '단계: 관찰\n행동: 두 조건을 비교해요.\n관찰: 달라진 점을 살펴요.\n기록: 실제 결과만 적어요.\n교사 팁: 답을 먼저 보여주지 않는다.', minutes: 20 },
        { activity: '단계: 토의\n근거를 비교해요.', minutes: 15 },
        { activity: '단계: 적용\n새 사례에 적용해요.', minutes: 10 },
      ],
      recordingTable: { columns, rowCount: 8 },
    },
  });
  const zip = await JSZip.loadAsync(await ppt.write({ outputType: 'arraybuffer' }));
  const slides = await Promise.all(zip.file(/^ppt\/slides\/slide\d+\.xml$/u).map(file => file.async('string')));
  const tables = slides.filter(xml => xml.includes('<a:tbl>'));
  assert.equal(tables.length, 6);
  assert.ok(slides.findIndex(xml => xml.includes('<a:tbl>')) < slides.findIndex(xml => xml.includes('활동 2 · 진행 순서')));
  assert.ok(tables.every(xml => (xml.match(/<a:tr\b/gu) || []).length === 5));
  for (const column of columns) assert.equal(tables.filter(xml => xml.includes(column)).length, 2);
  assert.ok(slides.some(xml => xml.includes('토의 질문') && !xml.includes('해설:')));
  assert.ok(slides.some(xml => xml.includes('토의 후 해설') && xml.includes('해설:')));
  assert.ok(slides.some(xml => xml.includes('편집한 목표')));
  assert.ok(slides.some(xml => xml.includes('앱 제작 비교 도식')));
  assert.ok(slides.some(xml => ['두 조건을 비교해요.', '달라진 점을 살펴요.', '실제 결과만 적어요.'].every(text => xml.includes(text))));
  assert.ok(!slides.some(xml => xml.includes('답을 먼저 보여주지 않는다.')));
  assert.match(slides[0], /FAF1E0/u);
  assert.match(slides[0], /2\/3차시/u);
  assert.ok(!slides.some(xml => xml.includes('도입 노트 전용')));
  assert.match(await zip.file('ppt/notesSlides/notesSlide1.xml').async('string'), /공식 기준 검증 문구[\s\S]*교사용 메모/u);
  const notes = await Promise.all(zip.file(/^ppt\/notesSlides\/notesSlide\d+\.xml$/u).map(file => file.async('string')));
  assert.ok(notes.some(xml => xml.includes('도입 노트 전용')));
  assert.ok(notes.some(xml => xml.includes('답을 먼저 보여주지 않는다.')));
});

test('presentation media links require HTTPS without embedded credentials', () => {
  assert.equal(mediaSourceUrl('https://example.org/'), 'https://example.org/');
  assert.equal(mediaSourceUrl('http://example.org/'), undefined);
  assert.equal(mediaSourceUrl('https://user:pass@example.org/'), undefined);
  assert.equal(mediaSourceUrl('javascript:alert(1)'), undefined);
});

test('long Korean text is preserved across readable lines', () => {
  const content = '관측기록자료'.repeat(80);
  const lines = slideLines(content);
  assert.equal(lines.join(''), content);
  assert.ok(lines.every(line => Array.from(line).length <= 20));
});
