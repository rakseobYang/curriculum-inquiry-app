# 2026-12-08 KST · 공개 앱 시연과 탐구 애니메이션

- 공개 사이트는 HTTP 200으로 열렸고, 화면과 CSS에서 행성·해안 배경과 청록·호박색을 확인했다. 제목과 질문에 주아체, 자막에 고운돋움을 사용했다. 주아체와 이용 조건은 [Google Fonts 주아체](https://github.com/google/fonts/tree/main/ofl/jua)에서 확인했고 SIL OFL 1.1 원문을 `video/assets/jua/OFL.txt`에 보관했다.
- 캡처 주소는 https://rakseobyang.github.io/curriculum-inquiry-app/ 이다. KST 21:38:35 첫 화면, 21:39:52 생성 중, 21:40:08 결과, 21:40:36 편집, 21:40:54 목록, 21:41:02 재열기 화면을 캡처했다. 화면에서 브라우저 메뉴, 관련 없는 저장 자료와 다운로드 목록을 자르고 색상과 본문은 유지했다.
- 입력 조건은 [9과01-01], 설계 1차시/전체 1차시, 45분, 종이·자·관찰 기록지·필기구, 가상 학급 4명 모둠이다. 추가 요청 원문은 “종이 구조 두 가지를 비교하고 측정값을 빈 표에 기록하도록 구성해 주세요.”다.
- Turnstile 성공 표시 후 공개 앱의 실제 AI 버튼을 실행했다. 생성 중 상태와 ‘실제 AI 초안’ 표시를 관찰했다. HTTP 상태 코드는 따로 수집하지 않았다. 학습 목표, 학생 탐구 절차, 기록표, 실생활 적용을 확인했다. 교과서 연계 미확인 및 교사 검토 필요 상태를 유지했다.
- 테스트 수업안 제목을 ‘종이 구조 탐구 · 영상 검증용’으로 바꾸고, 종이 크기와 받침 간격을 같게 하고 처짐을 자로 재도록 탐구 절차를 구체화했다. 별도 항목으로 저장하고 목록에서 다시 열어 문장을 확인했다.
- PowerPoint 다운로드가 완료된 63,107바이트의 PPTX를 데스크톱 PowerPoint의 보호된 보기로 열었다. PowerPoint에서 읽기 전용으로 17장을 읽고 7장(변경 절차), 10장(빈 기록표), 16장(실생활 적용)을 출력·확인했다. 적용 과제와 일부 활동 세부 항목은 교사 보완이 필요하다. 이 시연에서 결과 파일의 전체 발표 모드와 실제 교실 수업은 검증하지 않았다.
- 장면별 타임라인은 `video/out/2026-12-08-inquiry-live-v2/timelines.json`에 있으며, 실사용 컷은 `screenshots/2026-12-08/live-app-demo/`의 실제 캡처와 PowerPoint 출력물을 참조한다. SVG 애니메이션의 눈·손·관찰 도구 움직임은 별도 대표 클립으로 렌더링했다. 반복 설명을 줄였고, Heami 음성을 가속하지 않았다.

| 장면 | 사용한 캡처·에셋 경로 | 등장 시각 | 검증 결과 |
| --- | --- | --- | --- |
| 우주 탐구 연출 | `video/inquiry-animation.jsx`, `public/discovery-world.jpg` | 두 영상 0:00 | 주아체, 프레임 기반 손짓과 위성 이동 |
| 보안경 관찰 연출·기록 비교 | `video/inquiry-animation.jsx` | 과정 0:06, 2:42 | 같은 캐릭터와 색, 자와 시선 이동 |
| 전후 비교 세 쌍 | `screenshots/2026-11-24/`, `screenshots/2026-11-25/`, `screenshots/2026-12-07/mobile-usability/` | 과정 0:13, 0:29, 0:45 | 첫 화면, 배경, 360px 기록표 비교 |
| 첫 화면·성취기준 | `live-app-demo/01-home.png`, `02b-standard-source.png` | 과정 0:59 | 선택 기준과 원문 |
| 수업 조건과 실제 추가 요청 | `live-app-demo/03-lesson-conditions.png`, `03c-class-request.png` | 과정 1:12 | 차시, 시간, 장비, 가상 학급 조건 |
| 실제 AI 요청·결과 | `live-app-demo/04b-ai-request-state.png`, `05-ai-result.png` | 과정 1:28, 트레일러 0:20 결과 | 생성 중, 실제 초안 |
| 탐구 절차 편집 | `live-app-demo/06b-procedure-before.png`, `07-after-edit.png` | 과정 1:42 | 동일 조건과 처짐 측정 추가 |
| 저장·목록·재열기 | `live-app-demo/08a-save-button.png`, `08-saved-list.png`, `09-reopened-plan.png` | 과정 1:55 | 작성 문장 유지 |
| PPTX 다운로드 | `live-app-demo/10a-pptx-button.png`, `10-pptx-download.png` | 과정 2:11 | 별도 PPTX 파일 생성 |
| PowerPoint 실제 파일 | `live-app-demo/11-pptx-slide-{7,10,16}.png` | 과정 2:23, 트레일러 0:28 절차 | PowerPoint 출력과 수정 문장 확인 |

## 최종 MP4 검사

- `video/out/2026-12-08-inquiry-live-v2/trailer-heami.mp4` 42.97초, 2,577,980바이트. `process-heami.mp4` 169.00초, 9,783,797바이트. 기존 영상과 원본 캡처를 보존했다.
- FFmpeg 전체 디코딩을 통과했다. WAV와 MP4 음성을 31개 구간에서 대조했으며 약 10ms 분석 단위에서 시차가 검출되지 않았다. 트레일러/과정 음성 피크는 각각 -6.7/-6.0 dBFS다.
- 대표 클립 세 개에서 동일한 캐릭터 영역의 프레임 픽셀이 시점에 따라 달라지는지 확인했다. 최종 MP4에서 `final-jua-space.png`, `final-lab.png`, `final-ai-result.png`, `final-edit.png`, `final-saved.png`, `final-pptx.png`를 다시 추출해 한국어 글꼴, 자막·캡처 배치와 개인정보 노출 여부를 확인했다. 발음·억양 평가는 청취 확인으로 남긴다.
- 앱 기능 변경, 커밋·푸시·최종 제출은 진행하지 않았다.
