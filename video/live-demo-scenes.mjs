import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const [directory, manifestName = 'live-scenes.json'] = process.argv.slice(2);
if (!directory) throw new Error('Provide the directory of verified live captures.');
const previous = JSON.parse(await readFile(new URL('./narrated-scenes.json', import.meta.url), 'utf8'));
const capture = (title, step, files, lines) => ({title, step, live:files.map(file => 'live/' + file + '.png'), lines});
const oneLine = (scene, line) => ({...scene, lines:[scene.lines[line]]});

const trailer = [
  {...previous.trailer[0], animation:'space'},
  {...previous.trailer[1], ...capture(previous.trailer[1].title, '1 · 입력', ['02b-standard-source','03-lesson-conditions'], previous.trailer[1].lines)},
  {...previous.trailer[2], ...capture(previous.trailer[2].title, '2 · 실제 AI 초안', ['05-ai-result'], previous.trailer[2].lines)},
  capture(previous.trailer[3].title, '3 · 수업용 PPTX', ['11-pptx-slide-7'], previous.trailer[3].lines),
  {...previous.trailer[4], animation:'compare'},
];

const processScenes = [
  {...oneLine(previous.process[0], 0), animation:'space'},
  {...oneLine(previous.process[1], 1), animation:'lab'},
  oneLine(previous.process[2], 1),
  previous.process[3],
  oneLine(previous.process[4], 0),
  previous.process[5],
  oneLine(previous.process[6], 0),
  previous.process[7],
  capture('공개 앱 · 성취기준과 조건', '1 · 선택', ['01-home','02b-standard-source'], [
    '공개 앱에서 과학적 탐구 방법 성취기준을 검색해 선택했습니다.',
    '선택한 기준의 공식 원문과 출처를 화면에서 확인했습니다.',
  ]),
  capture('공개 앱 · 조건과 추가 요청', '2 · 입력', ['03-lesson-conditions','03c-class-request'], [
    '전체 한 차시 중 첫 차시, 사십오 분, 종이와 자를 포함한 준비물을 사용했습니다.',
    '네 명 모둠을 설정하고, 종이 구조 두 가지를 비교해 빈 표에 기록하도록 요청했습니다.',
  ]),
  capture('공개 앱 · 실제 AI 생성', '3 · 실제 AI', ['04b-ai-request-state','05-ai-result'], [
    '보안 확인을 거쳐 공개 앱에서 실제 인공지능 초안 생성을 실행했습니다.',
    '초안이 표시됐으며 과학 내용과 교과서 연계 여부는 교사의 검토가 필요합니다.',
  ]),
  capture('공개 앱 · 탐구 절차 편집', '4 · 편집', ['06b-procedure-before','07-after-edit'], [
    '초안의 종이 구조 비교를 교실에서 따라 하기 쉬운 활동으로 구체화했습니다.',
    '받침 간격을 같게 유지하고 자로 처짐을 재어 기록하라는 조건을 추가했습니다.',
  ]),
  capture('공개 앱 · 저장 후 다시 열기', '5 · 저장', ['08a-save-button','08-saved-list','09-reopened-plan'], [
    '다른 자료를 건드리지 않고 검증용 수업안을 저장했습니다.',
    '저장 목록에서 검증용 수업안을 찾았습니다.',
    '다시 열린 활동지에서 수정한 탐구 절차가 유지됐습니다.',
  ]),
  capture('공개 앱 · 수업용 PPTX 출력', '6 · 다운로드', ['10a-pptx-button','10-pptx-download'], [
    '마이크로소프트 파워포인트용 만들기 버튼을 실행했습니다.',
    '브라우저에서 검증용 파워포인트 파일의 다운로드 완료를 확인했습니다.',
  ]),
  capture('PowerPoint · 탐구 절차와 기록표', '7 · 실열기', ['11-pptx-slide-7','11-pptx-slide-10','11-pptx-slide-16'], [
    '파워포인트에서 파일을 열어, 탐구 절차에 교사의 수정이 반영됐는지 확인했습니다.',
    '관찰값을 쓰는 빈 기록표 슬라이드도 확인했습니다.',
    '실생활 적용 문항과 안전 조건은 수업 전에 교사가 보완할 수 있습니다.',
  ]),
  {...oneLine(previous.process[12], 0), animation:'compare'},
];

await writeFile(join(directory, manifestName), JSON.stringify({trailer, process:processScenes}, null, 2) + '\n', {flag:'wx'});
