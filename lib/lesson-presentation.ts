import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import type { LessonDraft } from './lesson-schema';
import { inquiryDirections, type InquiryDirection } from './inquiry-activities.ts';
import { evidenceScope, reviewItems, reviewKeys, textbookStatus, type lessonReviewSummary } from './lesson-review.ts';
import type { PresentationMaterials } from './presentation-media.ts';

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
  materials,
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
  materials?: PresentationMaterials;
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
  const solutionPattern = /(?:^|\r?\n)[ \t]*(?:해설|예시 답안|정답)[ \t]*[:：]/u;
  const stagePattern = /^단계[ \t]*[:：][ \t]*(관찰|토의|적용)[ \t]*$/mu;
  function addObservationDiagram(question: string) {
    const accent = nextAccent();
    const slide = addFramedSlide('그림을 보고 비교해요', accent);
    const gas = standardCode === '[9과06-03]';
    for (const [index, x] of [.86, 6.88].entries()) {
      slide.addShape(pptx.ShapeType.roundRect, { x, y: 1.65, w: 5.58, h: 3.37, rectRadius: .18,
        fill: { color: colors.panel }, line: { color: colors.border } });
      slide.addText(gas ? ['조건 A · 차가운 물', '조건 B · 미지근한 물'][index] : ['조건 A', '조건 B'][index], {
        ...theme, x: x + .26, y: 1.92, w: 5, h: .43, fontSize: 24, bold: true, color: accent,
      });
      if (gas) {
        slide.addShape(pptx.ShapeType.rect, { x: x + 1.6, y: 3.44, w: 2.38, h: 1.11,
          fill: { color: colors.background }, line: { color: accent, width: 2 } });
        slide.addShape(pptx.ShapeType.roundRect, { x: x + 2.37, y: 3.22, w: .84, h: 1.09,
          fill: { color: colors.panel }, line: { color: accent, width: 2 } });
        slide.addShape(pptx.ShapeType.ellipse, { x: x + 2.49, y: 2.57, w: .6, h: .57,
          fill: { color: colors.panel }, line: { color: accent, width: 2, dashType: 'dash' } });
      } else {
        slide.addText('같게 둘 것과 바꿀 것을 정해요.', {
          ...theme, x: x + .32, y: 3.05, w: 4.94, h: .64, fontSize: 21, align: 'center',
        });
      }
    }
    const prompt = slideLines(question, 70);
    if (prompt.length <= 2) slide.addText(prompt.join('\n'), {
      ...theme, x: .88, y: 5.22, w: 11.5, h: .93, fontSize: 23, bold: true,
    });
    slide.addText('앱 제작 비교 도식 · 실제 사진이나 관찰 결과가 아닙니다.', {
      ...theme, x: .88, y: 6.28, w: 11.5, h: .3, fontSize: 14, color: colors.muted,
    });
  }

  function addPhoto(photo: NonNullable<PresentationMaterials['photo']>) {
    const slide = addFramedSlide('사진에서 무엇이 보이나요?', nextAccent());
    const scale = Math.min(6.3 / photo.width, 4.1 / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    slide.addImage({ data: photo.data, x: .82 + (6.3 - w) / 2, y: 1.58 + (4.1 - h) / 2, w, h,
      altText: photo.title });
    const lines = slideLines(photo.question, 34);
    if (lines.length <= 7) slide.addText(lines.join('\n'), {
      ...theme, x: 7.45, y: 1.83, w: 4.87, h: 3.5, fontSize: 19, valign: 'top',
    });
    else addSection('사진 관찰 질문', photo.question, undefined, true);
    slide.addText('사진 출처 열기', {
      ...theme, x: .88, y: 5.93, w: 6.2, h: .35, fontSize: 15, color: colors.muted,
      hyperlink: { url: photo.source },
    });
    addSection('사진 출처와 이용 조건', `${photo.title}\n제작자 · ${photo.creator}\n${photo.terms}`);
  }

  function addVideo(video: NonNullable<PresentationMaterials['video']>) {
    const slide = addFramedSlide('영상 관찰 · 재생하기', nextAccent());
    if (video.qr) slide.addImage({ data: video.qr, x: 9.1, y: 1.75, w: 2.75, h: 2.75, altText: '영상 링크 QR' });
    slide.addText('영상 링크 열기', { ...theme, x: .95, y: 2.01, w: 7.6, h: .72, fontSize: 26,
      hyperlink: { url: video.url } });
    slide.addText('인터넷 연결 필요 · PPT에 영상 파일을 삽입하지 않았습니다.', {
      ...theme, x: .95, y: 3.16, w: 7.5, h: .62, fontSize: 17,
    });
    addSection('영상 출처와 재생 구간', `${video.title}\n제작자 · ${video.creator}\n이용 조건 · ${video.terms}\n재생 구간 · ${video.range}`);
    addSection('보기 전에 생각해요', video.before, undefined, true);
    addSection('본 뒤에 근거를 말해요', video.after, undefined, true);
    addSection('온라인 재생이 안 될 때', video.offline);
  }

  function addProcessDiagram() {
    const accent = nextAccent();
    const slide = addFramedSlide('탐구는 이렇게 이어져요', accent);
    const steps = ['비교 조건을 정해요', '관찰을 기록해요', '기록으로 설명해요'];
    steps.forEach((step, index) => {
      const x = .89 + index * 3.96;
      slide.addShape(pptx.ShapeType.roundRect, { x, y: 2.33, w: 3.58, h: 2.45,
        fill: { color: colors.panel }, line: { color: colors.border } });
      slide.addText(String(index + 1), { ...theme, x: x + .22, y: 2.6, w: 3.14, h: .82,
        fontSize: 36, color: accent, bold: true, align: 'center' });
      slide.addText(step, { ...theme, x: x + .16, y: 3.67, w: 3.26, h: .72, fontSize: 20, align: 'center' });
    });
    slide.addText('앱 제작 과정 도식', { ...theme, x: .91, y: 5.92, w: 10, h: .32, fontSize: 15, color: colors.muted });
  }

  function addActivityCard(activity: string, index: number, timing: string) {
    const fields = { 행동: [] as string[], 관찰: [] as string[], 기록: [] as string[] };
    const notes: string[] = [];
    let field: keyof typeof fields | 'note' = '행동';
    for (const line of activity.split(/\r?\n/u)) {
      if (stagePattern.test(line.trim())) continue;
      const match = /^(행동|관찰|기록|교사 팁|예상 반응|해설|정답)[ \t]*[:：][ \t]*(.*)$/u.exec(line.trim());
      if (match) field = match[1] in fields ? match[1] as keyof typeof fields : 'note';
      const content = match?.[2] ?? line.trim();
      if (content) (field === 'note' ? notes : fields[field]).push(content);
    }
    const cards = Object.entries(fields).flatMap(([label, texts]) => {
      const lines = slideLines(texts.join('\n'), 45);
      return Array.from({ length: Math.ceil(lines.length / 2) }, (_, part) =>
        ({ label: part ? `${label} 계속` : label, lines: lines.slice(part * 2, part * 2 + 2) }));
    });
    const accent = nextAccent();
    for (let offset = 0; offset < cards.length; offset += 3) {
      const slide = addFramedSlide(`활동 ${index + 1} · ${offset ? '계속' : '진행 순서'}`, accent);
      slide.addText(timing, { ...theme, x: .86, y: 1.49, w: 11.4, h: .42, fontSize: 20, color: accent });
      cards.slice(offset, offset + 3).forEach(({ label, lines }, row) => {
        const y = 2.03 + row * 1.4;
        slide.addShape(pptx.ShapeType.rect, { x: .86, y, w: 11.57, h: 1.22,
          fill: { color: colors.panel }, line: { transparency: 100 } });
        slide.addText(label, { ...theme, x: 1.06, y: y + .21, w: 2.1, h: .66, bold: true, fontSize: 20, color: accent });
        lines.forEach((line, n) => slide.addText(line, {
          ...theme, x: 3.24, y: y + .13 + n * .48, w: 8.95, h: .46, fontSize: 22,
        }));
      });
      if (target === 'powerpoint' && !offset && notes.length) slide.addNotes(notes.join('\n'));
    }
  }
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
    const match = solutionPattern.exec(text);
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
    materials && !materials.video && '영상 미확보 · 관찰 도식 또는 준비한 실물로 진행',
  ].filter(Boolean).join('\n\n'), true);
  if (materials?.photo) addPhoto(materials.photo);
  else if (materials?.diagram === 'comparison') {
    const marker = draft.investigationQuestion.search(solutionPattern);
    addObservationDiagram(value(marker < 0 ? draft.investigationQuestion : draft.investigationQuestion.slice(0, marker)));
  }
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
  if (materials?.video) addVideo(materials.video);
  addSection('탐구 전 · 준비물과 안전', value(draft.materialsAndSafety));
  if (materials?.diagram === 'comparison') addProcessDiagram();
  addSection('직접 해 보기 · 탐구 절차',
    value(investigationLines.filter(line => !planningCue.test(line.trim())).join('\n')));
  let elapsed = 0;
  const stageIndex = (stage: string) => draft.phases.findIndex(phase => stagePattern.exec(phase.activity)?.[1] === stage);
  const observation = stageIndex('관찰');
  const discussion = stageIndex('토의');
  const application = stageIndex('적용');
  const inSequence = observation >= 0 && observation < discussion && discussion < application;
  function addRecords() {
    addSection('관찰·측정 기록 안내', value(draft.record));
    addRecordingTable(draft.recordingTable);
  }
  function addDiscussion() {
    addQuestion('토의 질문 · 어떤 근거가 있나요?', draft.explanation, '토의 후 해설', true);
    addSection('증거와 함께 · 핵심 개념', value(draft.concepts));
  }
  if (!draft.phases.length) addSection('활동 순서와 시간', missing);
  draft.phases.forEach((phase, index) => {
    const minutes = Number.isFinite(phase.minutes) && phase.minutes > 0 ? phase.minutes : 0;
    const timing = minutes ? `${minutes}분 · 수업 시작 후 ${elapsed}~${elapsed + minutes}분` : `시간: ${missing}`;
    addActivityCard(phase.activity, index, timing);
    if (inSequence && index === observation) addRecords();
    if (inSequence && index === discussion) addDiscussion();
    if (inSequence && index === application) addSection('새로운 상황에 적용하기', value(draft.application));
    elapsed += minutes;
  });
  if (!inSequence) {
    addRecords();
    addDiscussion();
    addSection('새로운 상황에 적용하기', value(draft.application));
  }
  addQuestion('스스로 확인하기', draft.assessment, '자기 확인 해설');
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
