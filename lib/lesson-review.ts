export type GenerationMode = 'official-curriculum-only' | 'local-template';

export const reviewItems = {
  objective: '성취기준과 학습 목표의 연결을 확인했습니다.',
  science: '과학 개념과 설명의 정확성을 확인했습니다.',
  feasibility: '탐구 절차·시간·준비물의 실행 가능성을 확인했습니다.',
  safety: '안전 수칙과 학생 수준의 적절성을 확인했습니다.',
  assessment: '평가와 실생활 적용의 적절성을 확인했습니다.',
} as const;
export type ReviewItem = keyof typeof reviewItems;
export const reviewKeys = Object.keys(reviewItems) as ReviewItem[];
export const reviewVersion = 1;
export const textbookStatus = '교과서 연계 미확인';
export const evidenceScope = '성취기준을 참고했으며 수업안 전체의 교육과정 적합성은 교사가 판단합니다.';

export function lessonReviewSummary(state: {
  generationMode?: GenerationMode;
  teacherEdited?: boolean;
  reviewVersion?: number;
  verifiedChecks?: Partial<Record<ReviewItem, boolean>>;
}) {
  const generation = state.generationMode === 'local-template' ? '기본 초안 · AI 미사용'
    : state.generationMode === 'official-curriculum-only' ? 'AI 생성 초안' : '생성 방식 확인 필요';
  const editing = state.teacherEdited === true ? '교사 수정'
    : state.teacherEdited === false ? '교사 수정 없음' : '수정 여부 확인 필요';
  const checks = state.reviewVersion === reviewVersion ? state.verifiedChecks : undefined;
  const count = reviewKeys.filter(key => checks?.[key] === true).length;
  const completion = count === reviewKeys.length ? '교사 검토 완료' : '교사 검토 필요';
  return { generation, editing, checks, count, completion };
}
