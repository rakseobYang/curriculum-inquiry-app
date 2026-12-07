import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import type { LessonDraft } from './lesson-schema';
import { inquiryDirections, inquiryExample, type InquiryDirection } from './inquiry-activities.ts';

const missing = '교사 보완 필요';
const lineLimit = 40;
const linesPerSlide = 9;

// Conservative line limits leave room for wider Korean glyphs and font substitution.
export function slideLines(text: string): string[] {
  const lines: string[] = [];
  for (const paragraph of (text.trim() || missing).split(/\r?\n/u)) {
    let line = '';
    let width = 0;
    for (const character of Array.from(paragraph)) {
      const units = /^[\x20-\x7e]$/u.test(character) ? 1 : 2;
      if (width + units > lineLimit) {
        lines.push(line.trimEnd());
        line = '';
        width = 0;
      }
      if (!line && /\s/u.test(character)) continue;
      line += character;
      width += units;
    }
    if (line) lines.push(line.trimEnd());
  }
  return lines.length ? lines : [missing];
}

export function makeLessonPresentation({
  title, standardCode, standardText, draft, teacherNotes, direction, target = 'powerpoint',
}: {
  title: string;
  standardCode: string;
  standardText?: string;
  draft: LessonDraft;
  teacherNotes?: string;
  direction?: InquiryDirection;
  target?: 'powerpoint' | 'canva';
}) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title.trim() || missing;
  const theme = { fontFace: 'Malgun Gothic', color: '173140', margin: 0 };
  let slideNumber = 0;
  const palette = ['07575C', '284976', '80501E'];
  let section = 0;

  function nextAccent() {
    return palette[section++ % palette.length];
  }

  function addFramedSlide(heading: string, accent: string) {
    const slide = pptx.addSlide();
    slide.background = { color: 'F5F9FA' };
    slide.addText(heading, {
      ...theme, x: .7, y: .55, w: 11.9, h: .7, fontSize: 24, bold: true, color: accent,
    });
    slide.addShape(pptx.ShapeType.rect, { x: .7, y: 1.27, w: 11.9, h: .04, fill: { color: accent }, line: { transparency: 100 } });
    slide.addText(`${standardCode}  ·  ${++slideNumber}`, {
      ...theme, x: .7, y: 6.85, w: 11.9, h: .25, fontSize: 12, color: '456272',
    });
    return slide;
  }

  function addSection(heading: string, content: string, notes?: string) {
    const accent = nextAccent();
    const lines = slideLines(content);
    for (let offset = 0; offset < lines.length; offset += linesPerSlide) {
      const slide = addFramedSlide(offset ? `${heading} · 계속` : heading, accent);
      lines.slice(offset, offset + linesPerSlide).forEach((line, index) => slide.addText(line, {
        ...theme, x: .7, y: 1.5 + index * .51, w: 11.9, h: .48, fontSize: 21, valign: 'middle',
      }));
      if (target === 'powerpoint' && notes?.trim() && offset === 0) slide.addNotes(notes);
    }
  }

  const value = (text: string) => text.trim() || missing;
  function addRecordingTable({ columns, rowCount }: LessonDraft['recordingTable']) {
    if (!columns.length || rowCount < 1) {
      addSection('관찰·측정 기록표', missing);
      return;
    }
    const accent = nextAccent();
    const columnsPerSlide = 2;
    const rowsPerSlide = 4;
    for (let row = 0; row < rowCount; row += rowsPerSlide) {
      const count = Math.min(rowsPerSlide, rowCount - row);
      for (let column = 0; column < columns.length; column += columnsPerSlide) {
        const headings = columns.slice(column, column + columnsPerSlide).map(value);
        const slide = addFramedSlide('관찰·측정 기록표', accent);
        slide.addText(`기록 ${row + 1}–${row + count}행 · 항목 ${column + 1}–${column + headings.length} / ${columns.length}`, {
          ...theme, x: .7, y: 1.49, w: 11.9, h: .32, fontSize: 16,
        });
        const header = ['행', ...headings].map(text => ({
          text, options: { bold: true, color: 'FFFFFF', fill: { color: accent } },
        }));
        const rows = Array.from({ length: count }, (_, index) => [
          { text: String(row + index + 1) }, ...headings.map(() => ({ text: '' })),
        ]);
        slide.addTable([header, ...rows], {
          ...theme, x: .7, y: 2, w: 11.9, colW: [.7, ...headings.map(() => 11.2 / headings.length)],
          rowH: [1.48, ...rows.map(() => .66)], margin: [5, 9, 5, 9], fontSize: 17,
          valign: 'middle', border: { type: 'solid', pt: .8, color: '9DB4BC' }, autoPage: false,
        });
      }
    }
  }
  addSection('수업 제목과 학습 목표', `${value(title)}\n학습 목표\n${value(draft.objective)}`,
    [draft.alignment, teacherNotes].filter(Boolean).join('\n'));
  if (standardText?.trim()) addSection('공식 교육과정 성취기준', standardText);
  addSection('도입 질문', value(draft.investigationQuestion));
  addSection('탐구 문제와 준비·안전', `${value(draft.investigationQuestion)}\n준비물과 안전\n${value(draft.materialsAndSafety)}`);
  addSection('탐구 활동 방법', value(draft.investigation));
  if (direction) {
    const guide = inquiryDirections[direction];
    const example = inquiryExample(standardCode, direction);
    addSection(guide.title, [example, ...guide.steps.map((step, index) => `${index + 1}. ${step}`)].filter(Boolean).join('\n'));
  }
  let elapsed = 0;
  if (!draft.phases.length) addSection('활동 순서와 시간', missing);
  draft.phases.forEach((phase, index) => {
    const minutes = Number.isFinite(phase.minutes) && phase.minutes > 0 ? phase.minutes : 0;
    const timing = minutes ? `${minutes}분 · 수업 시작 후 ${elapsed}~${elapsed + minutes}분` : `시간: ${missing}`;
    addSection(`활동 ${index + 1} · 진행 순서`, `${timing}\n${value(phase.activity)}`);
    elapsed += minutes;
  });
  addSection('관찰·측정 기록 안내', value(draft.record));
  addRecordingTable(draft.recordingTable);
  // Split only when the teacher explicitly starts an explanation on a new line.
  const discussion = value(draft.explanation);
  const solutionStart = discussion.search(/\r?\n[ \t]*(?:해설|예시 답안)[ \t]*[:：]/u);
  if (solutionStart > 0) {
    addSection('토의 질문', discussion.slice(0, solutionStart));
    addSection('토의 후 해설', discussion.slice(solutionStart));
  } else {
    addSection('토의와 근거로 설명하기', discussion);
  }
  addSection('핵심 개념 정리', value(draft.concepts));
  addSection('실생활 적용과 마무리 평가', `실생활 적용\n${value(draft.application)}\n마무리 평가\n${value(draft.assessment)}`, draft.assessment);
  return pptx;
}

export async function powerpointWithFade(presentation: ReturnType<typeof makeLessonPresentation>) {
  const bytes = await presentation.write({ outputType: 'arraybuffer' });
  if (!(bytes instanceof ArrayBuffer)) throw new Error('Unexpected PPTX output');
  const zip = await JSZip.loadAsync(bytes);
  const slides = zip.file(/^ppt\/slides\/slide\d+\.xml$/u);
  await Promise.all(slides.map(async slide => {
    const xml = await slide.async('string');
    const marker = '</p:clrMapOvr>';
    if (!xml.includes(marker)) throw new Error('Unexpected slide layout');
    zip.file(slide.name, xml.replace(marker,
      marker + '<p:transition spd="med" advClick="1"><p:fade/></p:transition>'));
  }));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
