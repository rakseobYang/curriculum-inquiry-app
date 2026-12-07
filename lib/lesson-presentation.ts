import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import type { LessonDraft } from './lesson-schema';
import { inquiryDirections, type InquiryDirection } from './inquiry-activities.ts';
import { evidenceScope, reviewItems, reviewKeys, textbookStatus, type lessonReviewSummary } from './lesson-review.ts';

const missing = '교사 보완 필요';
const linesPerSlide = 7;
const appearances = {
  night: { background: '111E38', panel: '1B2C4B', text: 'F5F7FF', muted: 'D0DEF2',
    accents: ['FFE49A', 'A8E3FF', 'F5BCE0', 'D9CAFF'], ink: '111E38', border: '7C92B5' },
  nature: { background: 'FAF1E0', panel: 'FFF9EC', text: '30251C', muted: '604A36',
    accents: ['704A28', '5A592D', '794735', '654A3E'], ink: 'FFF9EC', border: '916E4C' },
} as const;
export type PresentationAppearance = keyof typeof appearances;

export async function availableKoreanPresentationFont() {
  for (const family of ['Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans CJK KR', 'Noto Sans KR']) {
    try {
      await new FontFace('PptLocalProbe', `local("${family}")`).load();
      return family;
    } catch {
      // A missing local font never triggers a network request.
    }
  }
  return 'Malgun Gothic'; // Presentation software can substitute its installed Korean font.
}

const characterUnits = (character: string) => /^[ilI1.,:;!'|() ]$/u.test(character) ? 1 : 2;

// Conservative line limits leave room for wider Korean glyphs and font substitution.
export function slideLines(text: string, lineLimit = 40): string[] {
  const lines: string[] = [];
  for (const paragraph of (text.trim() || missing).split(/\r?\n/u)) {
    let line = '';
    let width = 0;
    for (const character of Array.from(paragraph)) {
      const units = characterUnits(character);
      if (width + units > lineLimit) {
        const lastSpace = line.lastIndexOf(' ');
        const breakAt = lastSpace >= line.length / 2 ? lastSpace : line.length;
        lines.push(line.slice(0, breakAt).trimEnd());
        line = line.slice(breakAt).trimStart();
        width = Array.from(line).reduce((sum, letter) => sum + characterUnits(letter), 0);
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
  appearance = 'night', fontFace = 'Malgun Gothic', lesson, plannedMinutes,
  provenance,
}: {
  title: string;
  standardCode: string;
  standardText?: string;
  draft: LessonDraft;
  teacherNotes?: string;
  direction?: InquiryDirection;
  target?: 'powerpoint' | 'canva';
  appearance?: PresentationAppearance;
  fontFace?: string;
  lesson?: { lesson: number; total: number };
  plannedMinutes?: number;
  provenance?: { review: ReturnType<typeof lessonReviewSummary>; standardSource?: string };
}) {
  if (plannedMinutes !== undefined &&
      (draft.phases.some(phase => !Number.isSafeInteger(phase.minutes) || phase.minutes < 1 || !phase.activity.trim()) ||
       draft.phases.reduce((total, phase) => total + phase.minutes, 0) !== plannedMinutes)) {
    throw new Error('Invalid lesson timing');
  }
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title.trim() || missing;
  pptx.theme = { headFontFace: fontFace, bodyFontFace: fontFace };
  const colors = appearances[appearance];
  const theme = { fontFace, lang: 'ko-KR', color: colors.text, margin: 0 };
  let slideNumber = 0;
  const palette = colors.accents;
  let section = 0;

  function nextAccent() {
    return palette[section++ % palette.length];
  }

  function addFramedSlide(heading: string, accent: string) {
    const slide = pptx.addSlide();
    slide.background = { color: colors.background };
    slide.addShape(pptx.ShapeType.rect, { x: .72, y: .63, w: .09, h: .56,
      fill: { color: accent }, line: { transparency: 100 } });
    slide.addText(heading, {
      ...theme, x: .99, y: .53, w: 11.55, h: .72, fontSize: 30, bold: true, color: accent,
    });
    slide.addShape(pptx.ShapeType.rect, { x: .7, y: 1.27, w: 11.9, h: .04, fill: { color: accent }, line: { transparency: 100 } });
    slide.addText([lesson && `${lesson.lesson}/${lesson.total}차시`, standardCode, ++slideNumber].filter(Boolean).join(' · '), {
      ...theme, x: .7, y: 6.86, w: 11.9, h: .29, fontSize: 14, color: colors.muted,
    });
    return slide;
  }

  function addSection(heading: string, content: string, notes?: string, prompt = false) {
    const accent = nextAccent();
    const lines = slideLines(content, prompt ? 52 : 58);
    for (let offset = 0; offset < lines.length; offset += linesPerSlide) {
      const slide = addFramedSlide(offset ? `${heading} · 계속` : heading, accent);
      slide.addShape(pptx.ShapeType.rect, { x: .72, y: 1.57, w: 11.88, h: 5.03,
        fill: { color: colors.panel }, line: { transparency: 100 } });
      lines.slice(offset, offset + linesPerSlide).forEach((line, index) => slide.addText(line, {
        ...theme, x: 1.05, y: 1.8 + index * .64, w: 11.22, h: .61,
        fontSize: prompt ? 28 : 24, valign: 'middle',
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
          text, options: { bold: true, color: colors.ink, fill: { color: accent } },
        }));
        const rows = Array.from({ length: count }, (_, index) => [
          { text: String(row + index + 1) }, ...headings.map(() => ({ text: '' })),
        ]);
        slide.addTable([header, ...rows], {
          ...theme, x: .7, y: 2, w: 11.9, colW: [.7, ...headings.map(() => 11.2 / headings.length)],
          rowH: [1.48, ...rows.map(() => .66)], margin: [5, 9, 5, 9], fontSize: 17,
          valign: 'middle', fill: { color: colors.panel },
          border: { type: 'solid', pt: .8, color: colors.border }, autoPage: false,
        });
      }
    }
  }
  const deferredAnswers: { heading: string; answer: string }[] = [];
  function addQuestion(heading: string, text: string, solutionHeading: string, showSolution = false) {
    const match = /(?:^|\r?\n)[ \t]*(?:해설|예시 답안|정답)[ \t]*[:：]/u.exec(text);
    if (!match) {
      addSection(heading, value(text), undefined, true);
      return;
    }
    const answer = text.slice(match.index).trim();
    addSection(heading, value(text.slice(0, match.index)), showSolution ? undefined : answer, true);
    if (showSolution) addSection(solutionHeading, answer);
    else if (target === 'canva') deferredAnswers.push({ heading: solutionHeading, answer });
  }

  const officialReference = standardText?.trim() && `공식 교육과정 성취기준 ${standardCode}\n${standardText}`;
  const review = provenance?.review;
  const teacherSummary = review && [
    `${review.generation} · ${review.editing}`,
    officialReference || '공식 성취기준 근거 확인 필요',
    provenance?.standardSource && `출처: ${provenance.standardSource}`,
    officialReference && evidenceScope,
    `${textbookStatus} · 디자인과 수업 흐름 참고 자료는 수업 내용의 근거에 포함하지 않습니다.`,
    `${review.completion} (${review.count}/${reviewKeys.length}) · 교사 자체 확인`,
    ...reviewKeys.map(key => `${review.checks?.[key] ? '확인함' : '확인 필요'} · ${reviewItems[key]}`),
  ].filter(Boolean).join('\n');
  addSection('오늘의 탐구', value(title), [
    teacherSummary || officialReference,
    draft.alignment, teacherNotes, direction && `선택한 탐구 방향 · ${inquiryDirections[direction].title}`,
  ].filter(Boolean).join('\n\n'), true);
  const objectiveLines = draft.objective.split(/\r?\n/u);
  const priorLearning = /^(?:단원 연결|이전 학습)[ \t]*[:：]/u;
  const links = objectiveLines.filter(line => priorLearning.test(line.trim()));
  if (links.length) addSection('배운 내용과 이어 보기', links.join('\n'));
  addSection('이번 차시 학습 목표', value(objectiveLines.filter(line => !priorLearning.test(line.trim())).join('\n')));
  addQuestion('생각 열기 · 무엇이 궁금한가요?', draft.investigationQuestion, '도입 질문 해설');
  const investigationLines = draft.investigation.split(/\r?\n/u);
  const planningCue = /^(?:사전 생각|탐구 계획)[ \t]*[:：]/u;
  const planning = investigationLines.filter(line => planningCue.test(line.trim()));
  if (planning.length) addSection('내 생각과 탐구 계획', planning.join('\n'), undefined, true);
  addSection('탐구 전 · 준비물과 안전', value(draft.materialsAndSafety));
  addSection('직접 해 보기 · 탐구 절차',
    value(investigationLines.filter(line => !planningCue.test(line.trim())).join('\n')));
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
  addQuestion('토의 질문 · 어떤 근거가 있나요?', draft.explanation, '토의 후 해설', true);
  addSection('증거와 함께 · 핵심 개념', value(draft.concepts));
  addQuestion('스스로 확인하기', draft.assessment, '자기 확인 해설');
  addSection('새로운 상황에 적용하기', value(draft.application));
  for (const { heading, answer } of deferredAnswers) addSection(heading, answer);
  if (target === 'canva' && teacherSummary) addSection('교사용 안내 · 근거와 검토', teacherSummary);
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
