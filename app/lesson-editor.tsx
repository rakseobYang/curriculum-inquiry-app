'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { PresentationAppearance } from '../lib/lesson-presentation';
import standardsData from '../data/standards.json';
import WorksheetDrafts from './worksheet-drafts';
import LessonRequestGuide from './lesson-request-guide';
import { lessonRequestConflict, lessonRequestFields, lessonRequestLimit } from '../lib/lesson-request';
import PresentationMaterialsEditor, { emptyPresentationMaterials, preparePresentationMaterials } from './presentation-materials';
import { suggestedEquipment } from '../lib/equipment-suggestions';
import { inquiryDirections, inquiryExample, isInquiryDirection, type InquiryDirection } from '../lib/inquiry-activities';
import { lessonSections, type LessonDraft, type LessonSection, type OfficialStandard } from '../lib/lesson-schema.ts';
import { evidenceScope, lessonReviewSummary, reviewItems, reviewKeys, reviewVersion, textbookStatus,
  type GenerationMode, type ReviewItem } from '../lib/lesson-review.ts';
import { createBackup, listPlans, parseBackup, removePlan, savePlan, savePlans,
  type StoredPlan } from '../lib/plan-store.ts';

type Standard = OfficialStandard;
type Generated = {
  status: 'generated';
  generationMode?: GenerationMode;
  alignmentStatus: 'teacher-review';
  officialStandard: { code: string; official_text: string; official_source: string };
  designedLesson: { lesson: number; total: number };
  plannedMinutes: number;
  plannedEquipment: string[];
  plannedClassConditions: string;
  lessonRequest?: string;
  timingAdjusted?: boolean;
  draft: LessonDraft;
  references: [];
};
type EditorState = {
  result: Generated;
  standard: Standard;
  title: string;
  inquiryDirection?: InquiryDirection;
  verifiedChecks?: Partial<Record<ReviewItem, boolean>>;
  teacherEdited?: boolean;
  reviewVersion?: number;
  alignmentNotes?: string;
};
type SavedPlan = StoredPlan;
type TurnstileApi = {
  render: (target: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileApi }
}

const standards = standardsData as Standard[];
const exampleCode = standards[0]?.code ?? '';
const exampleKeyword = ['세포', '탐구'].find(word => standards.some(row => row.official_text.includes(word))) ?? '';
const generationUrl = process.env.NEXT_PUBLIC_GENERATION_API_URL?.trim() ?? '';
const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
const aiConfigured = Boolean(generationUrl && turnstileSiteKey);
const generationMessages: Record<string, string> = {
  'service-unconfigured': 'AI 생성 서비스가 설정되지 않았습니다. Workers와 Turnstile 설정을 확인해 주세요.',
  'invalid-input': '입력한 차시와 수업 조건을 확인해 주세요.',
  'input-too-large': '입력 내용이 허용 크기를 넘었습니다. 입력을 줄여 주세요.',
  'standard-unverified': '공식 확인된 2022 개정 성취기준이 없습니다.',
  'origin-not-allowed': '이 사이트에서 생성 요청을 보낼 수 없습니다.',
  'verification-failed': '보안 확인이 만료되었거나 승인되지 않았습니다. 새 보안 확인 후 다시 생성해 주세요.',
  'verification-unavailable': '요청 확인 서비스에 연결하지 못했습니다. 다시 시도해 주세요.',
  'generation-limit': '이 네트워크의 오늘 생성 한도에 도달했습니다. 나중에 다시 시도해 주세요.',
  'rate-limit-unavailable': '사용량 제한 서비스를 확인할 수 없어 생성을 중단했습니다.',
  'model-unavailable': 'AI 모델에 연결하지 못했습니다. 가짜 응답으로 대체하지 않았습니다.',
  'model-output-invalid': 'AI 초안의 필수 항목이나 기록표 형식을 확인하지 못했습니다. 요청을 짧게 다듬고 다시 생성해 주세요.',
  'model-json-invalid': 'AI 응답이 완전한 수업안 형식으로 도착하지 않았습니다. 다시 생성해 주세요.',
  'model-timing-invalid': 'AI가 입력한 수업 시간 안에 배치할 수 있는 활동 순서를 만들지 못했습니다. 다시 생성해 주세요.',
};
const sections = Object.keys(lessonSections) as LessonSection[];

function normalizeSearch(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\[\]]/gu, '').replace(/[–—−]/gu, '-');
}

function officialSourceUrl(source: string) {
  const url = source.match(/https:\/\/[^\s]+$/u)?.[0];
  return url && URL.canParse(url) ? url : undefined;
}

function isEditorState(value: unknown): value is EditorState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const state = value as Partial<EditorState>;
  const standard = state.standard;
  const result = state.result;
  return Boolean(standard?.verified === true && standard.curriculum === '2022' && result?.status === 'generated' &&
    result.officialStandard?.code === standard.code &&
    (result.generationMode === undefined || result.generationMode === 'official-curriculum-only' || result.generationMode === 'local-template') &&
    result.alignmentStatus === 'teacher-review' &&
    (result.lessonRequest === undefined || (typeof result.lessonRequest === 'string' && result.lessonRequest.length <= lessonRequestLimit)) &&
    Array.isArray(result.references) && result.references.length === 0 && Number.isSafeInteger(result.plannedMinutes) &&
    typeof state.title === 'string');
}

export default function LessonEditor() {
  const [databaseStatus, setDatabaseStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saved, setSaved] = useState<SavedPlan[]>([]);
  const [savedQuery, setSavedQuery] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const lessonForm = useRef<HTMLFormElement>(null);
  const [inquiryDirection, setInquiryDirection] = useState<InquiryDirection>('graph');
  const [equipmentInput, setEquipmentInput] = useState('');
  const [lessonRequest, setLessonRequest] = useState('');
  const [editor, setEditor] = useState<EditorState>();
  const [editorId, setEditorId] = useState('');
  const [pptBusy, setPptBusy] = useState(false);
  const [pptAppearance, setPptAppearance] = useState<PresentationAppearance>('night');
  const [pptMaterials, setPptMaterials] = useState(emptyPresentationMaterials);
  const [pptMessage, setPptMessage] = useState('');
  const [pptError, setPptError] = useState('');
  const [generationError, setGenerationError] = useState('');
  const [saveError, setSaveError] = useState('');
  const pptInFlight = useRef(false);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [busy, setBusy] = useState(false);
  const generationInFlight = useRef(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [turnstileError, setTurnstileError] = useState('');
  const [turnstileAttempt, setTurnstileAttempt] = useState(0);
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const turnstileWidget = useRef<string | undefined>(undefined);
  const backupInput = useRef<HTMLInputElement>(null);
  const standard = standards.find(row => row.code === selected);
  const result = editor?.result;
  const matchingStandards = standards.filter(row =>
    normalizeSearch(row.code).includes(normalizeSearch(query)) ||
    normalizeSearch(row.official_text).includes(normalizeSearch(query)));
  const matchingPlans = saved.filter(plan => plan.title.toLocaleLowerCase().includes(savedQuery.trim().toLocaleLowerCase()));
  const phaseMinutes = result?.draft.phases.reduce((total, phase) => total + phase.minutes, 0) ?? 0;
  const plannedMinutes = result?.plannedMinutes ?? phaseMinutes;
  const validTiming = Boolean(result && phaseMinutes === plannedMinutes && result.draft.phases.every(phase =>
    phase.activity.trim() && Number.isSafeInteger(phase.minutes) && phase.minutes > 0));
  const columns = result?.draft.recordingTable.columns ?? [];
  const validColumns = columns.length >= 2 && columns.every(column => column.trim()) &&
    new Set(columns.map(column => column.trim())).size === columns.length;
  const review = lessonReviewSummary({ ...editor, generationMode: result?.generationMode });
  const officialEvidence = editor && standards.find(row => row.code === editor.standard.code &&
    row.official_text === editor.standard.official_text && row.official_source === editor.standard.official_source);
  const hasUnsavedPlan = Boolean(editor && JSON.stringify(editor) !== savedSnapshot);

  useEffect(() => {
    let active = true;
    listPlans().then(rows => {
      if (!active) return;
      setSaved(rows);
      setDatabaseStatus('ready');
    }).catch(() => {
      if (!active) return;
      setDatabaseStatus('error');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!aiConfigured || !turnstileContainer.current) return;
    let active = true;
    let script = document.querySelector<HTMLScriptElement>('#cloudflare-turnstile-script');
    const failed = '보안 확인을 불러오지 못했습니다. 접속 상태를 확인하고 보안 확인을 다시 시도해 주세요.';
    const onLoadError = () => {
      if (!active) return;
      setTurnstileToken('');
      setTurnstileError(failed);
    };
    const render = () => {
      if (!active || !window.turnstile || !turnstileContainer.current || turnstileWidget.current) return;
      try {
        turnstileWidget.current = window.turnstile.render(turnstileContainer.current, {
          sitekey: turnstileSiteKey,
          action: 'generate',
          callback: (token: string) => {
            if (!active) return;
            setTurnstileToken(token);
            setTurnstileError('');
          },
          'expired-callback': () => {
            if (!active) return;
            setTurnstileToken('');
            setTurnstileError('보안 확인이 만료됐습니다. 새로운 확인을 완료해 주세요.');
          },
          'error-callback': () => {
            if (!active) return;
            setTurnstileToken('');
            setTurnstileError('보안 확인에 실패했습니다. 접속 상태를 확인하고 보안 확인을 다시 시도해 주세요.');
          },
        });
        setTurnstileReady(true);
      } catch {
        onLoadError();
      }
    };
    if (window.turnstile) render();
    else {
      if (!script) {
        script = document.createElement('script');
        script.id = 'cloudflare-turnstile-script';
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
      }
      script.addEventListener('load', render);
      script.addEventListener('error', onLoadError);
      if (!script.isConnected) document.head.appendChild(script);
    }
    return () => {
      active = false;
      script?.removeEventListener('load', render);
      script?.removeEventListener('error', onLoadError);
      if (!window.turnstile) script?.remove();
      if (turnstileWidget.current && window.turnstile) window.turnstile.remove(turnstileWidget.current);
      turnstileWidget.current = undefined;
    };
  }, [turnstileAttempt]);

  useEffect(() => {
    if (!hasUnsavedPlan) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedPlan]);

  function confirmDiscard() {
    return !hasUnsavedPlan || window.confirm('저장하지 않은 수업안이 있습니다. 현재 수업안을 닫을까요?');
  }

  async function refreshPlans() {
    const rows = await listPlans();
    setSaved(rows);
    setDatabaseStatus('ready');
  }

  function editDraft(change: Partial<LessonDraft>) {
    if (!editor || !result) return;
    setEditor({ ...editor, teacherEdited: true, reviewVersion, verifiedChecks: {}, result: { ...result,
      draft: { ...result.draft, ...change } } });
  }

  async function saveCurrentPlan() {
    if (!editor || !editor.title.trim() || !validTiming || !validColumns || databaseStatus !== 'ready') return;
    setBusy(true);
    setError('');
    setSaveError('');
    setFeedback('');
    try {
      const now = new Date().toISOString();
      const previous = saved.find(row => row.id === editorId);
      const plan: SavedPlan = {
        id: editorId || crypto.randomUUID(),
        title: editor.title.trim(),
        editorState: editor as unknown as Record<string, unknown>,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      await savePlan(plan);
      setEditorId(plan.id);
      setSavedSnapshot(JSON.stringify(editor));
      await refreshPlans();
      setFeedback('이 브라우저에 수업안을 저장했습니다.');
    } catch {
      setSaveError('브라우저 저장 공간에 기록하지 못했습니다. 편집 내용은 남아 있습니다. 사이트 저장 권한과 여유 공간을 확인한 뒤 다시 저장해 주세요.');
    } finally { setBusy(false); }
  }

  function openPlan(plan: SavedPlan) {
    if (!confirmDiscard()) return;
    const state = plan.editorState as unknown as EditorState;
    if (!isEditorState(state)) { setError('저장 자료의 형식을 확인할 수 없습니다.'); return; }
    setEditor(state);
    setPptMaterials(emptyPresentationMaterials);
    setEditorId(plan.id);
    setSavedSnapshot(JSON.stringify(state));
    setQuery('');
    setSelected(state.standard.code);
    setInquiryDirection(isInquiryDirection(state.inquiryDirection) ? state.inquiryDirection : 'graph');
    setEquipmentInput(state.result.plannedEquipment.join(', '));
    setLessonRequest(state.result.lessonRequest ?? '');
    const conditions = {
      lesson: state.result.designedLesson.lesson,
      totalLessons: state.result.designedLesson.total,
      minutes: state.result.plannedMinutes,
      studentConditions: state.result.plannedClassConditions ?? '',
    };
    for (const [name, value] of Object.entries(conditions)) {
      const input = lessonForm.current?.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.value = String(value);
    }
    setGenerationError('');
    setFeedback('브라우저에 저장된 수업안을 열었습니다.');
    setError('');
    setSaveError('');
    setPptError('');
    requestAnimationFrame(() => document.getElementById('lesson-review')?.scrollIntoView());
  }

  async function deletePlan(plan: SavedPlan) {
    if (!window.confirm(`“${plan.title}” 수업안을 이 브라우저에서 삭제할까요?`)) return;
    setError('');
    try {
      await removePlan(plan.id);
      if (editorId === plan.id) {
        setEditor(undefined);
        setEditorId('');
        setSavedSnapshot('');
      }
      await refreshPlans();
      setFeedback('이 브라우저의 저장 자료를 삭제했습니다.');
    } catch { setError('수업안을 삭제하지 못했습니다.'); }
  }

  function startNewPlan() {
    if (!confirmDiscard()) return;
    setEditor(undefined);
    setLessonRequest('');
    setPptMaterials(emptyPresentationMaterials);
    setEditorId('');
    setSavedSnapshot('');
    setFeedback('새 수업안을 준비합니다.');
    setError('');
  }

  function downloadBackup() {
    if (databaseStatus !== 'ready') return;
    const blob = new Blob([JSON.stringify(createBackup(saved), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `curriculum-inquiry-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback('백업 파일을 내려받았습니다. 안전한 위치에 보관해 주세요.');
  }

  async function restoreBackup(file?: File) {
    if (!file) return;
    if (!window.confirm('백업에 든 수업안을 복원할까요? 같은 ID의 자료는 백업 내용으로 바뀌고 나머지 저장 자료는 유지됩니다.')) {
      if (backupInput.current) backupInput.current.value = '';
      return;
    }
    setBusy(true);
    setError('');
    try {
      const rows = await parseBackup(file);
      await savePlans(rows);
      await refreshPlans();
      setFeedback(`${rows.length}개 수업안을 이 브라우저에 복원했습니다.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '백업을 복원하지 못했습니다.');
    } finally {
      setBusy(false);
      if (backupInput.current) backupInput.current.value = '';
    }
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const useAi = aiConfigured;
    if (!standard || busy || generationInFlight.current || (useAi && !turnstileToken)) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const missingField = [
      ['lesson', '설계할 차시'], ['totalLessons', '전체 차시'], ['minutes', '수업 시간'],
    ].find(([name]) => !fields.get(name));
    if (missingField) {
      setGenerationError(`${missingField[1]} 값을 입력해 주세요.`);
      (form.elements.namedItem(missingField[0]) as HTMLInputElement | null)?.focus();
      return;
    }
    const lesson = Number(fields.get('lesson'));
    const totalLessons = Number(fields.get('totalLessons'));
    const minutes = Number(fields.get('minutes'));
    if (!Number.isSafeInteger(lesson) || !Number.isSafeInteger(totalLessons) || lesson < 1 || lesson > totalLessons || totalLessons > 50 ||
        !Number.isSafeInteger(minutes) || minutes < 1 || minutes > 300) {
      setGenerationError('설계할 차시는 전체 차시 이하여야 합니다. 전체 1–50차시, 수업 시간 1–300분을 정수로 입력해 주세요.');
      return;
    }
    const equipment = String(fields.get('equipment') ?? '').split(',').map(value => value.trim()).filter(Boolean);
    const studentConditions = String(fields.get('studentConditions') ?? '').trim();
    const request = lessonRequest.trim();
    const conflict = lessonRequestConflict(request, { standardCode: standard.code, lesson, totalLessons, minutes, equipment });
    if (request.length > lessonRequestLimit || conflict) {
      setGenerationError(conflict ? `${conflict} 요청문이나 입력란을 확인해 주세요.` : '수업 요청이 너무 깁니다. 요청을 줄여 주세요.');
      return;
    }
    if (!confirmDiscard()) return;
    setError('');
    setGenerationError('');
    setFeedback('');
    if (!useAi) {
      const requestFields = lessonRequestFields(request);
      const phases = [
        { activity: '성취기준을 읽고 관찰하거나 비교할 질문 정하기', weight: 2 },
        { activity: '안전을 확인하고 모둠별로 관찰 자료 기록하기', weight: 5 },
        { activity: '자료를 근거로 설명하고 새로운 상황에 적용하기', weight: 3 },
      ].slice(0, Math.min(minutes, 3));
      const weight = phases.reduce((sum, phase) => sum + phase.weight, 0);
      let remaining = minutes;
      const draft: LessonDraft = {
        objective: [
          requestFields['학생 수준·선수학습'] && `이전 학습: ${requestFields['학생 수준·선수학습'].replace(/\n/gu, ' ')}`,
          requestFields['이번 차시의 목표'] || `${standard.code}의 수행을 목표로 탐구 자료를 모으고 근거로 설명한다. 구체적인 수행 목표는 교사가 공식 원문과 대조해 정한다.`,
        ].filter(Boolean).join('\n'),
        concepts: '공식 원문에서 핵심 개념을 골라 관찰하기 전에 학생의 생각을 확인한다.',
        investigationQuestion: '무엇을 비교하거나 관찰하면 성취기준의 질문에 답할 수 있을까? 실제 관찰 대상은 교사가 정한다.',
        investigation: [requestFields['학생이 직접 할 탐구'] || [inquiryExample(standard.code, inquiryDirection), ...inquiryDirections[inquiryDirection].steps].filter(Boolean).join('\n'),
          studentConditions ? `학급 조건: ${studentConditions}. 조건에 맞게 역할과 설명 방법을 조정한다.` : ''].filter(Boolean).join('\n'),
        record: requestFields['관찰·측정·기록할 내용'] || '조건, 관찰 또는 측정 결과, 단위를 기록한다. 측정값이 없으면 관찰한 사실로 작성한다.',
        explanation: '주장을 한 문장으로 쓰고 기록표의 근거와 관련 과학 개념을 연결한다.',
        application: '교사가 선정한 새로운 생활 사례에 같은 설명을 적용하고 적용의 한계를 말한다.',
        assessment: '질문과 관찰 방법의 연결, 기록의 명확성, 근거를 사용한 설명을 확인한다.',
        materialsAndSafety: `가용 장비: ${equipment.join(', ') || '입력 없음'}. 활동 전 교사가 도구 사용과 안전 조건을 확인한다.`,
        alignment: '교사가 공식 성취기준과 활동을 대조한다. 이 기본 양식에는 교과서 근거를 사용하지 않았다.',
        phases: phases.map((phase, index) => {
          const duration = index === phases.length - 1 ? remaining : 1 + Math.floor((minutes - phases.length) * phase.weight / weight);
          remaining -= duration;
          return { activity: phase.activity, minutes: duration };
        }),
        recordingTable: { columns: ['관찰 조건', '관찰·측정 결과', '단위 또는 메모'], rowCount: 3 },
      };
      setEditor({ standard, inquiryDirection, teacherEdited: false, reviewVersion, title: `${standard.code} 기본 수업안`, result: {
        status: 'generated', generationMode: 'local-template', alignmentStatus: 'teacher-review',
        officialStandard: { code: standard.code, official_text: standard.official_text, official_source: standard.official_source },
        designedLesson: { lesson, total: totalLessons }, plannedMinutes: minutes, plannedEquipment: equipment,
        plannedClassConditions: studentConditions, lessonRequest: request, draft, references: [],
      } });
      setPptMaterials(emptyPresentationMaterials);
      setEditorId('');
      setSavedSnapshot('');
      setSaveError('');
      setPptError('');
      setFeedback('기본 양식으로 초안을 만들었습니다. 수업에 맞게 활동과 평가를 편집하세요.');
      return;
    }
    generationInFlight.current = true;
    setGenerating(true);
    setBusy(true);
    try {
      const response = await fetch(generationUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          standardCode: standard.code,
          lesson,
          totalLessons,
          minutes,
          equipment,
          studentConditions,
          ...(request && { lessonRequest: request }),
          turnstileToken,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.status !== 'generated' || data?.generationMode !== 'official-curriculum-only') {
        setGenerationError(generationMessages[data?.status] ?? 'AI 응답을 받지 못했습니다. 잠시 후 다시 생성해 주세요.');
        return;
      }
      const next: EditorState = { result: { ...data as Generated, lessonRequest: request }, standard, inquiryDirection, teacherEdited: false, reviewVersion,
        title: `${standard.code} 교육과정 기반 수업안` };
      if (!isEditorState(next)) { setGenerationError('AI 응답 형식을 검증하지 못했습니다. 잠시 후 다시 생성해 주세요.'); return; }
      setEditor(next);
      setPptMaterials(emptyPresentationMaterials);
      setEditorId('');
      setSavedSnapshot('');
      setSaveError('');
      setPptError('');
      setFeedback('실제 AI 초안입니다. 공식 교육과정 기반이며 교과서와 연계하지 않았습니다.');
    } catch (cause) {
      const timeout = cause instanceof DOMException && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      setGenerationError(timeout ? '30초 안에 AI가 응답하지 않았습니다. 잠시 후 다시 생성해 주세요.'
        : 'AI 서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 생성해 주세요.');
    } finally {
      setBusy(false);
      generationInFlight.current = false;
      setGenerating(false);
      setTurnstileToken('');
      if (turnstileWidget.current && window.turnstile) window.turnstile.reset(turnstileWidget.current);
    }
  }

  const matchingSaved = matchingPlans;
  return <>
    <aside className="storage-notice" role="note">
      저장한 수업안은 이 브라우저의 IndexedDB에만 보관됩니다. 브라우저 프로필·기기를 바꾸거나 사이트 데이터를 지우면 사라질 수 있으니 백업 파일을 내려받아 보관해 주세요.
    </aside>
    {error && <p role="alert">{error}</p>}
    {feedback && <p role="status">{feedback}</p>}
    {databaseStatus === 'loading' && <p role="status">이 브라우저의 저장 공간을 확인하고 있습니다.</p>}
    {databaseStatus === 'error' && <p role="alert">IndexedDB를 사용할 수 없습니다. 브라우저의 사이트 저장 권한과 여유 공간을 확인해 주세요.</p>}
    <form id="lesson-form" ref={lessonForm} className="controls" noValidate onSubmit={event => void generate(event)}>
      <h2>수업안 입력</h2>
      <h3>성취기준 선택</h3>
      <div className="search-row">
        <label>성취기준 검색<input value={query} onChange={event => setQuery(event.target.value)}
          aria-describedby="standard-search-help" placeholder={`예: ${exampleCode} 또는 ${exampleKeyword}`}/></label>
        <button type="button" className="secondary" disabled={!query} onClick={() => setQuery('')}>검색어 지우기</button>
      </div>
      <small id="standard-search-help">코드나 원문의 단어를 검색한 뒤 아래 목록에서 성취기준을 선택하세요.</small>
      <p className="search-count" role="status">성취기준 {matchingStandards.length}개</p>
      <label>2022 개정 중학교 과학 성취기준<select value={selected} required onChange={event => {
        const code = event.target.value;
        setSelected(code);
        setEquipmentInput(suggestedEquipment(code));
      }}>
        <option value="">성취기준 선택</option>
        {matchingStandards.map(row => <option key={row.code} value={row.code}>{row.code} {row.official_text}</option>)}
      </select></label>
      {matchingStandards.length === 0 && <p role="status">검색 결과가 없습니다. 원문에 있는 짧은 단어 하나로 검색하거나, 검색어를 지우고 전체 목록에서 선택하세요.</p>}
      {standard && <section className="standard-card" aria-label="공식 성취기준 근거">
        <p><strong>교육과정 공식 원문 · 2022 개정</strong><br/>{standard.official_text}</p>
        <p>출처: {standard.official_source} · 데이터 기준 커밋 {standard.dataset_commit}</p>
        {officialSourceUrl(standard.official_source) && <a href={officialSourceUrl(standard.official_source)} target="_blank" rel="noreferrer">교육부 고시 열기</a>}
        <p className="evidence-status"><strong>{textbookStatus}</strong><br/>
          공개 배포본에는 표시와 외부 전송이 승인된 교과서 근거가 없습니다. 교과서 쪽수·차시를 추정하지 않습니다. 과학 3 자료는 2015 개정 참고 자료이며 2022 개정 교과서로 표시하지 않습니다.</p>
      </section>}
      {standard && <fieldset className="inquiry-directions">
        <legend>수업 방향 선택</legend>
        {Object.entries(inquiryDirections).map(([key, option]) => <label className="direction-choice" key={key}>
          <input type="radio" name="inquiry-direction" value={key} checked={inquiryDirection === key}
            onChange={event => { if (isInquiryDirection(event.target.value)) setInquiryDirection(event.target.value); }} />
          <span><strong>{option.title}</strong><small>{option.summary}</small></span>
        </label>)}
        <a href={`activity/?${new URLSearchParams({ standard: standard.code, mode: inquiryDirection })}`}>학생 활동실 미리 열기</a>
      </fieldset>}
      <h3>수업 조건 입력</h3>
      <div className="grid">
        <label>설계할 차시<input name="lesson" type="number" min="1" max="50" required defaultValue="1"/></label>
        <label>전체 차시<input name="totalLessons" type="number" min="1" max="50" required defaultValue="1"/></label>
        <label>수업 시간(분)<input name="minutes" type="number" min="1" max="300" required defaultValue="45"/></label>
      </div>
      <label>탐구 준비물<input name="equipment" maxLength={1200} value={equipmentInput}
        onChange={event => setEquipmentInput(event.target.value)} aria-describedby="equipment-help"
        placeholder="성취기준을 선택하면 준비물이 채워집니다"/></label>
      <small id="equipment-help">기준에 맞춘 활동용 제안입니다. 수업 방식, 학교 장비와 안전 조건에 맞게 수정하세요.</small>
      <button type="button" className="secondary equipment-reset" disabled={!standard}
        onClick={() => setEquipmentInput(suggestedEquipment(selected))}>추천 준비물 다시 채우기</button>
      <label>학급 조건<input name="studentConditions" maxLength={400} placeholder="예: 4명씩 모둠, 측정 도구 사용 경험 없음"/></label>
      <LessonRequestGuide value={lessonRequest} onChange={setLessonRequest}
        basicMode={!aiConfigured} />
      <small>학생 이름 등 개인정보나 건강·가정 정보를 입력하지 마세요.</small>
      {!aiConfigured
        ? <p role="status">공식 성취기준과 수업 조건을 브라우저의 기본 양식에 채워 초안을 만듭니다.</p>
        : <div className="turnstile-wrap"><p>자동 요청 방지 확인 후 AI 초안을 요청합니다.</p><div ref={turnstileContainer} />
          {turnstileError ? <p role="alert">{turnstileError} 입력은 유지됩니다.</p>
            : !turnstileToken && <p role="status">{turnstileReady ? '보안 확인이 완료되면 생성할 수 있습니다.' : '보안 확인을 불러오는 중입니다.'}</p>}
          {!turnstileToken && <button type="button" className="secondary" disabled={generating} onClick={() => {
            setTurnstileError('');
            setTurnstileReady(false);
            setTurnstileAttempt(value => value + 1);
          }}>보안 확인 다시 시도</button>}</div>}
      {!standard && <p>수업안을 만들려면 위 목록에서 성취기준을 선택해 주세요.</p>}
      {generationError && <p role="alert">{generationError} 수업 조건과 기존 편집 내용은 유지됩니다.</p>}
      {generating && <p role="status">AI가 수업안 초안을 만드는 중입니다. 요청이 끝날 때까지 기다려 주세요.</p>}
      <button disabled={busy || !standard || (aiConfigured && !turnstileToken)}>
        {!aiConfigured ? '기본 수업안 만들기' :
          generating ? '실제 AI 생성 중…' : '교육과정 기반 AI 초안 생성'}
      </button>
    </form>

    {editor && result && <article id="lesson-review">
      <h2>탐구 기록 · 수업안 검토</h2>
      <p className="review-warning"><strong>{review.generation} · {review.editing}</strong><br/>
        {textbookStatus} · {review.completion} ({review.count}/{reviewKeys.length})</p>
      <details className="controls">
        <summary>성취기준과 근거 범위 보기</summary>
        {officialEvidence ? <>
          <p><strong>2022 개정 성취기준 공식 원문 {officialEvidence.code}</strong><br/>{officialEvidence.official_text}<br/>출처: {officialEvidence.official_source}</p>
          {officialSourceUrl(officialEvidence.official_source) && <a href={officialSourceUrl(officialEvidence.official_source)} target="_blank" rel="noreferrer">교육부 고시 열기</a>}
          <p>{evidenceScope}</p>
        </> : <p>공식 성취기준 근거 확인 필요. 저장된 원문·출처를 공개 데이터에서 확인하지 못했습니다.</p>}
        <p>이 수업안에 사용하거나 표시하도록 확인된 교과서 근거가 없습니다. PPT 디자인과 수업 흐름 참고 자료는 수업 내용의 근거에 포함하지 않습니다.</p>
      </details>
      {officialEvidence && <p className="print-content"><strong>{officialEvidence.code}</strong> · {officialEvidence.official_text}<br/>출처: {officialEvidence.official_source}</p>}
      <WorksheetDrafts code={editor.standard.code} draft={result.draft} />
      {isInquiryDirection(editor.inquiryDirection) && <section className="activity-guide">
        <h3>학생 참여 활동 · {inquiryDirections[editor.inquiryDirection].title}</h3>
        <ol>{inquiryDirections[editor.inquiryDirection].steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p className="controls">아래 링크를 학생에게 공유하면 같은 성취기준과 도구가 열립니다.</p>
        <a className="controls" href={`activity/?${new URLSearchParams({
          standard: editor.standard.code, mode: editor.inquiryDirection,
        })}`}>학생 탐구 활동실 열기</a>
      </section>}
      {hasUnsavedPlan && <p role="status">저장하지 않은 변경 사항이 있습니다.</p>}
      {!hasUnsavedPlan && editorId && <p role="status">현재 수업안은 이 브라우저에 저장되어 있습니다.</p>}
      <label className="controls">수업안 제목<input value={editor.title} maxLength={160}
        onChange={event => setEditor({ ...editor, title: event.target.value, teacherEdited: true, reviewVersion, verifiedChecks: {} })}/></label>
      <p>설계 차시 {result.designedLesson.lesson} / 전체 {result.designedLesson.total}차시 · 수업 {result.plannedMinutes}분</p>
      {result.timingAdjusted === true && <p>생성할 때 활동별 시간을 입력한 수업 시간에 맞춰 조정했습니다. 단계별 배분을 검토해 주세요.</p>}
      <p>준비물 {result.plannedEquipment.join(', ') || '없음'}</p>
      {result.plannedClassConditions && <p>학급 조건 {result.plannedClassConditions}</p>}
      {result.lessonRequest && <details className="controls">
        <summary>생성에 입력한 수업 요청</summary>
        <p className="worksheet-instructions">{result.lessonRequest}</p>
      </details>}
      <section aria-labelledby="alignment-check-title">
        <h3 id="alignment-check-title">교사 검토 항목</h3>
        <p role="status">{review.completion} · 교사 확인 {review.count}/{reviewKeys.length}개</p>
        <p>수업안과 공식 원문을 대조해 직접 확인하세요. 이 기록은 교사의 자체 확인입니다. 수업안 내용을 수정하면 다시 확인이 필요합니다.</p>
        <ul>{reviewKeys.map(key => <li key={key}>
          <label className="check-option controls"><input type="checkbox" checked={review.checks?.[key] === true}
            onChange={event => setEditor({ ...editor, reviewVersion, verifiedChecks: { ...review.checks, [key]: event.target.checked } })}/>
            <span>{reviewItems[key]}</span></label>
          <span className="print-content">{review.checks?.[key] ? '교사 확인' : '확인 필요'} · {reviewItems[key]}</span>
        </li>)}</ul>
        <label className="controls">교사 점검 메모<textarea maxLength={1000} value={editor.alignmentNotes ?? ''}
          onChange={event => setEditor({ ...editor, alignmentNotes: event.target.value })}/></label>
        {editor.alignmentNotes?.trim() && <p className="print-content">교사 점검 메모 · {editor.alignmentNotes}</p>}
      </section>
      <p><strong>수업 설계</strong> · 초안과 교사 편집 내용</p>
      {sections.map(key => <section key={key}>
        <h3>{lessonSections[key]}</h3>
        <textarea className="controls" aria-label={lessonSections[key]} value={result.draft[key]}
          onChange={event => editDraft({ [key]: event.target.value })}/>
        <p className="print-content">{result.draft[key]}</p>
        {key === 'record' && <>
          <label className="controls">기록표 빈 행 수<select value={result.draft.recordingTable.rowCount}
            onChange={event => editDraft({ recordingTable: { ...result.draft.recordingTable, rowCount: Number(event.target.value) } })}>
            {[2, 3, 4, 5, 6, 7, 8].map(count => <option key={count} value={count}>{count}</option>)}
          </select></label>
          {!validColumns && <p role="status">기록표 열 제목을 입력하고 중복을 없애 주세요.</p>}
          <small className="record-scroll-hint controls" id="record-editor-hint">열이 화면보다 많으면 표 안에서 좌우로 이동해서 편집하세요.</small>
          <div className="record-scroll" role="region" aria-label="관찰·측정 기록표 편집" aria-describedby="record-editor-hint" tabIndex={0}>
          <table className="record-table"><caption>학생 관찰·측정 기록표</caption><thead><tr>
            {result.draft.recordingTable.columns.map((column, index) => <th key={index} scope="col">
              <textarea className="controls record-heading" rows={3} aria-label={`기록표 열 ${index + 1}`} maxLength={60} value={column}
                onChange={event => editDraft({ recordingTable: { ...result.draft.recordingTable,
                  columns: result.draft.recordingTable.columns.map((item, i) => i === index ? event.target.value : item) } })}/>
              <span className="print-content">{column}</span>
            </th>)}
          </tr></thead><tbody>{Array.from({ length: result.draft.recordingTable.rowCount }, (_, row) => <tr key={row}>
            {columns.map((_, column) => <td key={column}></td>)}
          </tr>)}</tbody></table>
          </div>
        </>}
      </section>)}
      <h3>시간 배분</h3>
      <p>계획 {plannedMinutes}분 · 단계 합계 {phaseMinutes}분</p>
      <small className="controls">PPT 활동 카드에는 ‘행동:’, ‘관찰:’, ‘기록:’, ‘교사 팁:’을 새 줄에 입력하세요. ‘단계: 관찰’, ‘단계: 토의’, ‘단계: 적용’을 각각 표시하면 해당 활동 바로 뒤에 기록표·토의·적용 자료가 이어집니다.</small>
      {!validTiming && <p role="status">각 활동을 입력하고 단계별 분 합계를 계획 시간에 맞춰 주세요.</p>}
      <ol>{result.draft.phases.map((phase, index) => {
        const start = result.draft.phases.slice(0, index).reduce((sum, item) => sum + item.minutes, 0);
        const interval = validTiming ? `${start}–${start + phase.minutes}분` : '';
        return <li key={index}>
          <div className="grid controls">
            <label>{index + 1}단계 활동<textarea aria-label={`${index + 1}단계 활동`} rows={3} maxLength={500} value={phase.activity}
              onChange={event => editDraft({ phases: result.draft.phases.map((item, i) => i === index
                ? { ...item, activity: event.target.value } : item) })}/></label>
            <label>{index + 1}단계 시간(분)<input type="number" min="1" max={plannedMinutes} value={phase.minutes || ''}
              onChange={event => editDraft({ phases: result.draft.phases.map((item, i) => i === index
                ? { ...item, minutes: Number(event.target.value) } : item) })}/></label>
            <button type="button" className="secondary" disabled={result.draft.phases.length === 1}
              onClick={() => editDraft({ phases: result.draft.phases.filter((_, i) => i !== index) })}>단계 삭제</button>
          </div>
          {interval && <span className="controls">수업 시작 기준 {interval}</span>}
          <span className="print-content">{phase.activity} ({phase.minutes}분){interval && ` · ${interval}`}</span>
        </li>;
      })}</ol>
      <button type="button" className="controls" disabled={result.draft.phases.length >= plannedMinutes}
        onClick={() => editDraft({ phases: [...result.draft.phases, { activity: '', minutes: 0 }] })}>활동 단계 추가</button>
      {!editor.title.trim() && <p className="controls">저장하려면 수업안 제목을 입력해 주세요.</p>}
      {saveError && <p className="controls" role="alert">{saveError}</p>}
      <button className="controls" disabled={busy || databaseStatus !== 'ready' || !editor.title.trim() || !validTiming || !validColumns}
        onClick={() => void saveCurrentPlan()}>{busy ? '저장 중…' : editorId ? '수업안 수정 저장' : '수업안 저장'}</button>
      <button className="controls" disabled={!validTiming || !validColumns} onClick={() => window.print()}>인쇄 / PDF 저장</button>
      <section id="presentation-options" className="controls">
      <h3>수업용 프레젠테이션</h3>
      <PresentationMaterialsEditor value={pptMaterials} onChange={setPptMaterials}/>
      <p>현재 편집한 수업안과 공식 성취기준을 사용합니다. 미래엔 자료는 사용 허가를 확인한 뒤 추가할 수 있습니다.</p>
      <p><small>학습 목표에 ‘이전 학습:’, 탐구 절차에 ‘탐구 계획:’으로 시작하는 줄을 쓰면 별도 슬라이드에 표시됩니다. 질문 또는 평가의 ‘정답:’이나 ‘해설:’은 새 줄에 씁니다.</small></p>
      <label>PPT 디자인<select value={pptAppearance} disabled={pptBusy}
        onChange={event => setPptAppearance(event.target.value === 'nature' ? 'nature' : 'night')}>
        <option value="night">밤하늘 탐구형</option>
        <option value="nature">자연 관찰형</option>
      </select></label>
      {!validTiming && <p role="status">PPT를 만들려면 활동을 입력하고 단계별 시간을 수업 시간에 맞춰 주세요.</p>}
      <div className="grid">
      {(['powerpoint', 'canva'] as const).map(target => <button key={target} type="button" disabled={pptBusy || !validTiming} onClick={async () => {
        if (pptInFlight.current) return;
        pptInFlight.current = true;
        setPptBusy(true);
        setPptMessage('');
        setPptError('');
        try {
          const { availableKoreanPresentationFont, makeLessonPresentation, powerpointWithFade } = await import('../lib/lesson-presentation');
          const { result: materials, warnings } = await preparePresentationMaterials(pptMaterials);
          const presentation = makeLessonPresentation({
            title: editor.title, standardCode: officialEvidence?.code ?? '',
            standardText: officialEvidence?.official_text,
            provenance: { review, standardSource: officialEvidence?.official_source },
            draft: result.draft, teacherNotes: editor.alignmentNotes, direction: editor.inquiryDirection, target,
            appearance: pptAppearance, fontFace: await availableKoreanPresentationFont(), lesson: result.designedLesson,
            plannedMinutes: result.plannedMinutes,
            materials,
          });
          const name = editor.title.replace(/[^가-힣\w .()-]/gu, '_').trim().slice(0, 75) || '수업용 PPT';
          if (target === 'canva') {
            await presentation.writeFile({ fileName: `${name}-Canva.pptx`, compression: true });
          } else {
            const url = URL.createObjectURL(await powerpointWithFade(presentation));
            const link = document.createElement('a');
            link.href = url;
            link.download = `${name}.pptx`;
            document.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
          }
          setPptMessage([target === 'canva' ? '파일을 내려받은 뒤 Canva에서 가져오세요.' : 'PowerPoint 파일 다운로드를 시작했습니다.', ...warnings].join(' '));
        } catch {
          setPptError('PPTX 파일을 만들지 못했습니다. 편집 내용은 남아 있습니다. 잠시 후 같은 버튼을 다시 눌러 주세요.');
        } finally {
          pptInFlight.current = false;
          setPptBusy(false);
        }
      }}>{target === 'canva' ? 'Canva용 PPT 만들기' : 'Microsoft PowerPoint용 PPT 만들기'}</button>)}
      </div>
      {pptBusy && <p role="status">PPT 만드는 중…</p>}
      {pptMessage && <p className="controls" role="status">{pptMessage}</p>}
      {pptError && <p className="controls" role="alert">{pptError}</p>}
      <p>PowerPoint용은 발표자 노트에 근거와 검토 상태를 넣습니다. Canva용은 개인 메모를 제외하고 마지막 교사용 안내 슬라이드에 표시합니다. 학생에게 공유하기 전에 안내 슬라이드를 제외하세요.</p>
      <a href="https://www.canva.com/" target="_blank" rel="noreferrer">Canva 열기</a>
      </section>
    </article>}

    <section id="saved-plans" className="controls saved-plans" aria-labelledby="saved-plans-title">
      <h2 id="saved-plans-title">내 수업안 · 이 브라우저</h2>
      <div className="grid">
        <label>저장한 수업안 검색<input type="search" value={savedQuery}
          onChange={event => setSavedQuery(event.target.value)} placeholder="제목 검색"/></label>
        <button type="button" disabled={databaseStatus !== 'ready' || busy} onClick={downloadBackup}>백업 다운로드</button>
        <label className="file-label">백업 복원<input ref={backupInput} type="file" accept="application/json,.json"
          disabled={databaseStatus !== 'ready' || busy} onChange={event => void restoreBackup(event.target.files?.[0])}/></label>
        <button type="button" disabled={busy} onClick={startNewPlan}>새 수업안</button>
      </div>
      {databaseStatus === 'ready' && saved.length === 0 && <div className="empty-state"><p role="status">아직 이 브라우저에 저장된 수업안이 없습니다.</p><a href="#lesson-form">수업안 작성으로 이동</a></div>}
      {saved.length > 0 && matchingSaved.length === 0 && <p role="status">검색 결과가 없습니다. 제목 검색어를 지우거나 다른 단어를 입력하세요.</p>}
      {matchingSaved.length > 0 && <ul className="saved-list">{matchingSaved.map(plan => <li key={plan.id}>
        <span>{plan.title}<small>수정 {new Date(plan.updatedAt).toLocaleString('ko-KR')}</small></span>
        <button type="button" disabled={busy} onClick={() => openPlan(plan)}>열기</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => void deletePlan(plan)}>삭제</button>
      </li>)}</ul>}
    </section>
  </>;
}
