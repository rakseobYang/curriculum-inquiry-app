export const inquiryDirections = {
  graph: {
    title: '측정하고 그래프로 설명하기',
    summary: '조건을 바꾸거나 비교하고, 측정값의 관계를 그래프로 확인합니다.',
    steps: [
      '성취기준을 읽고, 바꾸거나 비교할 조건과 기록할 관찰값을 정합니다. 수치로 측정하기 어려우면 분류별 개수를 기록하세요.',
      '단위를 확인하고 같은 방법으로 두 번 이상 측정합니다. 조건과 관찰값을 표에 입력합니다.',
      '그래프의 패턴을 찾고 실제 값 두 개를 근거로 설명합니다. 반복 측정에서 달라질 수 있는 이유도 적습니다.',
    ],
  },
  video: {
    title: '관찰 영상을 편집하고 근거 찾기',
    summary: '짧은 영상을 찍고 변화가 드러나는 구간을 골라 근거 자막을 붙입니다.',
    steps: [
      '성취기준과 관련된 변화, 모형 또는 비교 대상을 고릅니다. 사람 얼굴이나 이름 없이 관찰 장면을 짧게 찍습니다.',
      '영상을 열어 관찰 근거가 잘 보이는 시작·끝을 정하고, 무엇이 어떻게 변하는지 자막을 작성합니다.',
      '편집한 구간을 재생하며 눈에 보이는 사실과 해석을 구분해 설명합니다. 같은 방법으로 다시 관찰할 조건을 정합니다.',
    ],
  },
} as const;

export type InquiryDirection = keyof typeof inquiryDirections;

export function isInquiryDirection(value: unknown): value is InquiryDirection {
  return value === 'graph' || value === 'video';
}

const examples: Record<string, Record<InquiryDirection, string>> = {
  '[9과02-01]': {
    graph: '준비된 세포 표본 사진의 같은 크기 구역에서 보이는 세포 수를 세고, 구역 번호와 개수를 기록하세요.',
    video: '준비된 세포 표본의 시야를 천천히 이동하며 반복해서 보이는 구조를 기록하세요.',
  },
  '[9과03-01]': {
    graph: '실온에 둔 미지근한 물의 온도를 같은 간격으로 읽고, 경과 시간과 온도를 기록하세요.',
    video: '시간을 두고 온도계 표시를 촬영한 뒤, 시작과 끝 값이 비교되는 구간을 고르세요.',
  },
  '[9과19-01]': {
    graph: '장난감 자동차가 직선으로 움직이는 모습을 관찰해 경과 시간과 출발선에서의 거리를 기록하세요.',
    video: '거리 표시를 따라 움직이는 장난감 자동차를 옆에서 촬영하고, 같은 시간 동안 이동한 거리가 비교되는 구간을 고르세요.',
  },
};

export function inquiryExample(code: string, direction: InquiryDirection): string | undefined {
  return examples[code]?.[direction];
}

export function validClip(start: number, end: number, duration: number) {
  return [start, end, duration].every(Number.isFinite) &&
    start >= 0 && end <= duration && end - start >= 0.25 && end - start <= 30;
}

export function plotPoints(values: readonly { x: number; y: number }[]) {
  if (!values.length) return [];
  const xs = values.map(point => point.x);
  const ys = values.map(point => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX;
  const spanY = Math.max(...ys) - minY;
  return values.map(point => ({
    x: spanX ? 48 + 256 * (point.x - minX) / spanX : 176,
    y: spanY ? 144 - 108 * (point.y - minY) / spanY : 90,
  }));
}
