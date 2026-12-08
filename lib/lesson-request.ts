export const lessonRequestLimit = 1600;

export const lessonRequestTemplate = `학생 수준·선수학습:
이번 차시의 목표:
학생이 직접 할 탐구:
관찰·측정·기록할 내용:
토의와 실생활 적용:
PPT에 필요한 시각 자료:
교사가 특별히 고려할 조건:`;

export const lessonRequestExample = `중학교 학생이 기체의 온도 변화에 따른 부피 변화를 직접 관찰하고 근거로 설명하는 수업을 설계해줘.
학생은 기체가 공간을 차지한다는 내용을 배운 상태야.

사용 가능한 준비물과 수업 시간은 위 입력값을 따라줘.
학생이 예상하기 → 탐구하기 → 변화 기록하기 → 모둠별 근거 비교하기 → 실생활에 적용하기 순서로 활동하게 해줘.

PPT에는 관찰을 유도하는 도입 사진 또는 도식, 학습 목표, 준비물과 안전 수칙, 단계별 활동 그림, 빈 기록표, 토의 질문, 개념 정리와 적용 문제를 넣어줘.
학생에게 보여줄 문장은 짧게 쓰고, 정답·예상 반응·진행 팁은 발표자 노트로 분리해줘.

사진과 영상은 관련성과 이용 조건이 확인된 자료만 사용하고, 영상은 시청 목적과 질문을 함께 제시해줘.
적합한 자료를 확보하지 못하면 임의의 링크를 만들지 마.
실험 결과를 미리 확정하지 말고, 구체적인 안전 조건과 관찰 가능성은 교사 확인 항목으로 남겨줘.`;

type Conditions = { standardCode: string; lesson: number; totalLessons: number; minutes: number; equipment: string[] };

export function lessonRequestConflict(request: string, conditions: Conditions) {
  for (const match of request.matchAll(/\[?(9과\s*\d{2}\s*-\s*\d{2})\]?/gu)) {
    const code = `[${match[1].replace(/\s/gu, '')}]`;
    if (code !== conditions.standardCode) return `요청문의 성취기준 ${code}와 선택한 ${conditions.standardCode}가 다릅니다.`;
  }
  for (const match of request.matchAll(/(\d+)\s*분(?:짜리)?\s*수업/gu)) {
    if (Number(match[1]) !== conditions.minutes) {
      return `요청문의 ${match[1]}분 수업과 입력한 ${conditions.minutes}분이 다릅니다.`;
    }
  }
  for (const line of request.split(/\r?\n/u)) {
    const time = /^\s*(?:수업\s*)?시간\s*[:：]\s*(\d+)\s*분\s*$/u.exec(line);
    if (time && Number(time[1]) !== conditions.minutes) {
      return `요청문의 ${time[1]}분과 입력한 수업 시간 ${conditions.minutes}분이 다릅니다.`;
    }
    const lesson = /^\s*(설계할 차시|전체 차시|차시)\s*[:：]\s*(\d+)\s*(?:차시)?\s*$/u.exec(line);
    if (lesson && Number(lesson[2]) !== (lesson[1] === '전체 차시' ? conditions.totalLessons : conditions.lesson)) {
      return `요청문의 ${lesson[1]} ${lesson[2]}와 위의 차시 입력값이 다릅니다.`;
    }
    const equipment = /^\s*(?:사용 가능한 )?(?:준비물|장비)\s*[:：]\s*(.+)$/u.exec(line);
    if (equipment) {
      const declared = new Set(conditions.equipment.map(name => name.replace(/\s/gu, '')));
      const missingEquipment = equipment[1].split(',').map(name => name.trim()).filter(name => !declared.has(name.replace(/\s/gu, '')));
      if (missingEquipment.length) return `요청문의 장비(${missingEquipment.join(', ')})가 위 준비물 목록에 없습니다.`;
    }
  }
}

// Basic mode can use text placed under known headings without interpreting free-form requests.
export function lessonRequestFields(request: string) {
  const headings = ['학생 수준·선수학습', '이번 차시의 목표', '학생이 직접 할 탐구', '관찰·측정·기록할 내용'] as const;
  type Heading = typeof headings[number];
  const fields: Partial<Record<Heading, string>> = {};
  let current: Heading | undefined;
  for (const line of request.split(/\r?\n/u)) {
    const tag = /^\s*([^:：]+)[:：]\s*(.*)$/u.exec(line);
    if (tag) {
      current = headings.find(heading => heading === tag[1].trim());
      if (current) fields[current] = tag[2].trim();
    } else if (current && line.trim()) {
      fields[current] = [fields[current], line.trim()].filter(Boolean).join('\n');
    }
  }
  return fields;
}
