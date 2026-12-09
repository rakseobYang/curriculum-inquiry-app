import {access, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const directory = process.argv[2];
if (!directory) throw new Error('Pass the folder with the verified public app captures.');
const previous = JSON.parse(await readFile(join(directory, 'live-scenes-final.json'), 'utf8'));
const url = 'rakseobyang.github.io/curriculum-inquiry-app/';
const live = (title, scenes, lines, extra = {}) => ({
  title, layout:'app', live:scenes.map(file => 'live/' + file + '.png'), lines, ...extra,
});
const noCharacter = ({animation: _animation, ...scene}) => scene.live ? {...scene, layout:'app'} : scene;

const trailer = [
  live(previous.trailer[0].title, ['01-home'], previous.trailer[0].lines, {preview:true}),
  live('성취기준과 수업 조건', ['02b-standard-source','03-lesson-conditions'], [
    '공식 성취기준을 고르고 차시와 시간을 입력하세요.',
    '추천 준비물은 학교 상황에 맞게 바꿀 수 있습니다.',
  ]),
  live('실제 AI 초안 만들기', ['04b-ai-request-state','05-ai-result'], [
    '조건을 넣어 공개 앱에서 실제 인공지능 초안을 만들었습니다.',
    '수업에 쓰기 전에는 교사가 내용을 검토합니다.',
  ], {preview:true, previewCue:1}),
  live('수업안을 편집하고 저장하기', ['07-after-edit','08-saved-list'], [
    '탐구 절차를 교실 상황에 맞게 고칠 수 있습니다.',
    '수업안을 이 브라우저에 저장하고 다시 엽니다.',
  ]),
  live('수업용 PPTX 다운로드', ['10a-pptx-button','11-pptx-slide-7'], [
    '마이크로소프트 파워포인트용 만들기 버튼을 실행했습니다.',
    '편집한 탐구 절차는 수업용 슬라이드에도 반영됩니다.',
  ], {preview:true, previewCue:1}),
  live(previous.trailer[4].title, ['01-home'], previous.trailer[4].lines, {note:url}),
];

const processScenes = previous.process.map(noCharacter);
processScenes[0] = live(processScenes[0].title, ['01-home'], processScenes[0].lines);
processScenes[1] = live(processScenes[1].title, ['09-reopened-plan'], processScenes[1].lines, {step:'교사 검토 화면'});
processScenes[8] = {...processScenes[8],live:['live/02b-standard-source.png','live/02b-standard-source.png']};
processScenes[processScenes.length - 1] = live(processScenes.at(-1).title, ['01-home'], processScenes.at(-1).lines, {note:url});

for (const scene of [...trailer, ...processScenes]) {
  await Promise.all((scene.live ?? []).map(file => access(join(directory, file.split('/').at(-1)))));
}
await writeFile(join(directory, 'app-focus-scenes.json'), JSON.stringify({trailer, process:processScenes}, null, 2) + '\n', {flag:'wx'});
