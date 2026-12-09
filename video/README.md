# 기말과제 영상 제작 및 현재 상태

## 확인한 과제 기준

[교수님 기말과제 안내 페이지](https://thlim-ai-agent.notion.site/41b1098d25ba8172938df83737a7eebd)에서 다음 조건을 확인했다.

- 트레일러: 30–60초, MP4. 앱을 누가 쓰는지와 무엇이 유용한지를 앞부분에 둔다.
- 과정 영상: 2–3분, MP4. 수정 전후 화면을 나란히 보여 주고, 무엇을 왜 바꿨는지와 AI에게 요청한 내용을 자막으로 담는다.
- 두 영상의 제작 코드는 `video/` 폴더에 둔다. 안내 페이지는 Remotion으로 만들 것을 제시한다.
- 화면 수정 전 캡처를 남겨 영상에 사용한다.

## 현재 보유 자료와 미완료 항목

`render.mjs`와 `verify.mjs`는 Edge를 이용해 정지 캡처와 자막 카드로 WebM 스토리보드 초안을 만든다. 현재 `process.webm` 약 24초, `trailer.webm` 약 9초이며, Remotion 프로젝트·MP4 출력·지정 길이·실제 앱 흐름은 아직 준비되지 않았다. 두 초안은 요구 규격을 충족하는 제출본이 아니다.

- [ ] Remotion 제작 코드로 과정 영상 2–3분과 트레일러 30–60초 구성
- [ ] 과정 영상에 수정 전후 병렬 화면, 변경 이유, 실제 AI 요청을 포함
- [ ] 두 영상 MP4를 렌더링하고 전체 재생 확인
- [ ] 앱 이름, 공개 저장소·배포 주소가 영상·체크리스트와 일치하는지 확인
- [ ] 제출 후 Padlet 글에는 영상 하나, 다른 영상은 댓글에 첨부

교수님 안내는 13주차 녹화 강의에서 자세한 제작법을 다룬다고 언급하지만, 그 강의 영상은 확인하지 않았다. 해상도·음성 조건은 안내 페이지에서 찾지 못해 임의로 요구사항에 추가하지 않는다.

## 현재 초안 재생

저장소 루트에서 `npm ci` 후 `node video/render.mjs`로 초안을 만들고 `node video/verify.mjs`로 WebM 재생·화면 크기·장면 전환을 확인할 수 있다. 이 명령은 과제 제출 규격의 Remotion MP4 산출을 수행하지 않는다.

`video/out/`은 `.gitignore` 대상이다. 최종 제출 전에 MP4 파일을 제출 패키지에 포함하고 별도 재생 확인을 해야 한다. Padlet에 게시하거나 저장소를 공개로 전환하는 작업은 계정·공개 설정 변경이므로 명시적 진행 지시 전에는 수행하지 않는다.
## 구현 전 영상 구성안

아래 시간은 제작 목표이며 아직 렌더링하지 않았다. 과정 영상 150초, 트레일러 45초는 확인된 안내의 길이 범위 안에서 정한 선택이다. 장면에서 가상 자료를 쓰면 화면에 ‘가상 자료 시연’을 표시하고, 실제 서비스에서 검증하지 않은 동작에는 ‘개발 중’ 표시를 넣는다. 누락된 실제 AI 요청 문구를 새로 만들어 과거 요청인 것처럼 쓰지 않는다.

### 과정 영상: 150초

| 시간 | 화면과 전달 내용 | 필요한 증거·준비 상태 |
|---|---|---|
| 0–12초 | 교사가 성취기준부터 탐구·설명·생활 문제 적용까지 연결해야 하는 과제와 앱 목표 | 제목·목표 자막 작성 가능 |
| 12–30초 | 2022 공식 기준과 교과서 내용 참고의 관계. 과학3은 2015 판본임을 표시 | 원자료 대신 직접 만든 구조 그림. 교수 강의를 시청했다는 문구 사용 금지 |
| 30–45초 | 실제 개발 날짜와 주요 변경을 타임라인으로 표시 | 현재 기록·커밋은 두 날짜분. 5일 요건은 실제 날짜 증거 확보 후 편집 |
| 45–65초 | 디자인 변경 1: 모바일 선택 상자의 수정 전후 병렬 비교, 변경 이유 | screenshots/mobile-before.png·mobile-after.png 보유. 당시 AI 요청 원문은 미보관 표시 |
| 65–85초 | 디자인 변경 2: 입력 단계 구획 개선의 전후 비교와 실제 요청 자막 | 제안 단계. 실제 수정·전후 캡처·요청 기록 확보 필요 |
| 85–105초 | 디자인 변경 3: 근거 범위·판본·권한 상태 가독성 개선의 전후 비교 | 제안 단계. 실제 수정·전후 캡처·요청 기록 확보 필요 |
| 105–130초 | 성취기준·조건 입력→근거→수업안→교사 수정·저장·출력 흐름 | 승인된 자료와 배포본 시연 필요. 가상 화면 사용 시 가상 시연임을 표시 |
| 130–142초 | 모바일·자료 미확보·실패 후 재시도와 확인한 한계 | 실서비스 인수 증거 확보 후 결과 표시. 형식 검사와 교사 내용 검토 구분 |
| 142–150초 | CHECKLIST·저장소·배포 주소 및 남은 개선 | 실제 열리는 주소만 표시. 미배포 URL을 만들지 않음 |

### 트레일러: 45초

| 시간 | 화면과 전달 내용 | 필요한 증거·준비 상태 |
|---|---|---|
| 0–6초 | ‘중학교 과학 교사를 위한 탐구 수업 설계’와 교사의 준비 과제 | 목표 소개 자막 |
| 6–15초 | 성취기준·차시·시간·장비 입력 | 승인된 시연 화면 또는 가상 자료 표시 |
| 15–28초 | 내용 이해→학생 탐구→근거 설명→새 생활 문제 적용의 결과 구조 | 교사 검토한 수업안 사례 필요 |
| 28–37초 | 출처 확인, 교사 수정과 저장·출력 | 실제 검증한 동작만 서비스 기능으로 표현 |
| 37–45초 | 앱 이름·대상 사용자·배포 주소 | 배포 완료 후 실제 URL 삽입 |

### Remotion 코드 준비 설계

구현이 시작되면 `video/` 안에 독립 패키지 설정, 진입점, 두 영상의 Composition 등록, 장면 컴포넌트, 검토한 공개 가능 이미지, 렌더 절차를 둔다. 현재 이 구조의 코드와 명령은 미작성이다. 기존 Edge WebM 제작 코드를 Remotion 코드로 표기하지 않는다.

제작 설정 제안은 1920×1080, 30fps이며 교수님 필수 사양으로 확정한 값이 아니다. 이 설정을 선택하면 과정 영상 4,500프레임, 트레일러 1,350프레임으로 구성한다. 최종 출력은 MP4로 하고 실제 길이·재생·한글 자막·전후 캡처 가독성을 확인한다. 해상도·음성에 관한 추가 강의 지침이 확인되면 먼저 반영한다.

### 최종 영상 완료 판단

- 두 MP4의 실제 길이가 각각 120–180초, 30–60초이고 처음부터 끝까지 재생된다.
- 실제 수정한 디자인 변경 3건이 CHECKLIST 행·전후 캡처·변경 이유와 일치한다.
- AI 요청 자막은 보관한 실제 요청에 근거하고 미보관 내역은 미보관으로 표시한다. 미보관 표시만으로 강의의 요청 자막 요건을 충족했다고 간주하지 않는다.
- 촬영 화면·자막·오디오에 원자료 페이지, OCR, 미승인 교과서 요약, 비밀키, 학생 식별정보가 포함되지 않는다.
- 사용된 화면의 커밋·캡처 날짜·가상/실서비스 여부를 제작 기록에서 추적할 수 있다.
- 공개 주소가 영상·README·CHECKLIST·제출 글에서 일치하고 비로그인 상태에서 열린다.

현재 보유한 WebM 두 편은 구성 참고 자료이며 위 항목의 완료 증거로 대신하지 않는다.

## Heami 내레이션과 Remotion MP4

최신 대본은 `narrated-scenes.json`에 있다. 초기 무음 스토리보드에 있던 외부 연결 계획은 현재 공개 앱에서 확인한 흐름으로 바꿨다. 제작 과정에는 첫 화면 작성 순서, 과학 탐구 배경, 모바일 기록표의 전후 캡처를 사용했다. 원문 발췌와 요청 요약은 화면에서 구분한다.

음성은 **Windows Microsoft Heami Desktop 한국어 여성 합성음**이다. 시험 음성처럼 기본 속도와 음량으로 합성한 문장별 WAV를 사용한다. 배경음악은 사용하지 않는다. Remotion은 WAV 길이에서 컷과 자막을 계산하며 각 문장 끝에 여유 프레임을 둔다. 생성 파일은 Git에서 제외한 `video/out/` 아래에 보관한다.

저장소 루트에서 PowerShell로 다음 명령을 실행한다. 기존 렌더링을 보존하려면 매번 다른 출력 폴더를 사용한다.

```powershell
$remotionTools = Join-Path $env:TEMP 'inquiry-remotion-tools'
npm.cmd install --prefix $remotionTools --no-audit --no-fund remotion@4.0.549 @remotion/renderer@4.0.549 @remotion/bundler@4.0.549 react@19.3.1 react-dom@19.3.1

$out = Join-Path (Get-Location) 'video/out/heami-new'
$videoSourceDir = (Resolve-Path .\video).Path
$source = Get-Content -Raw -Encoding UTF8 .\video\build-narration.ps1
& ([scriptblock]::Create($source.Replace('$PSScriptRoot', '$videoSourceDir'))) -OutputDir $out

$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'
node video/render-narrated.mjs $out $remotionTools $edge
python video/verify-narrated.py $out (Get-Command ffmpeg.exe).Source
```

마지막 검사는 FFmpeg 실행 파일이 필요하다. PATH에 등록되어 있지 않으면 `(Get-Command ffmpeg.exe).Source` 대신 실제 FFmpeg 실행 파일 경로를 인수로 전달한다.

### 영화풍 배경과 마인드맵

Remotion은 공개 앱의 행성·해안 배경, 남색·청록·호박색, 번들 고운돋움 글꼴을 사용한다. 밝은 자막 카드와 별·궤도 도형은 영상 안에서 그린다. 트레일러의 마인드맵은 한 차시를 만드는 흐름, 과정 영상의 마인드맵은 개발 목적·비교·검증·교사 검토를 보여 준다.

`render-narrated.mjs`의 선택적 네 번째 인수로 장면 JSON을 지정할 수 있다. `live` 배열은 문장 순서에 대응하는 실제 캡처 경로를 포함하며 경로는 출력 폴더의 `media/` 기준이다. `step`은 캡처 왼쪽 위에 넣는 단계 표지다. 실제 생성의 결과를 설명하는 장면은 해당 결과를 확보한 후에만 사용한다.

기존 영상의 내레이션을 재사용할 때는 이전 출력의 `media/`를 새 출력 폴더에 복사한 뒤 장면 JSON을 넘긴다. 음성이 바뀐 경우에는 대응하는 WAV를 새로 생성한다. 새 검증 촬영이 보류되면 이전 검증 장면에 ‘기존 검증 기록’ 표기를 남긴다.

### 주아체·탐구 애니메이션과 실제 앱 촬영

- 제목과 탐구 질문은 [Google Fonts 주아체](https://github.com/google/fonts/tree/main/ofl/jua)를 사용한다. `assets/jua/`에 글꼴과 SIL OFL 1.1 원문이 있다. 자막·설명은 앱의 고운돋움이다. 두 글꼴 로딩이 완료된 뒤 렌더링한다.
- `inquiry-animation.jsx`는 별·위성·손짓·눈·관찰 도구를 프레임에 맞춰 움직이는 자체 SVG 연출이다. 화면의 ‘탐구 연출’ 표지로 실제 앱 조작과 구분한다.
- 2026-12-08 실제 화면의 자른 캡처와 PowerPoint에서 내보낸 이미지, 영상 장면 JSON은 `screenshots/2026-12-08/live-app-demo/`에 있다. 화면 이미지의 색은 그대로 유지한다. 내레이션은 동일한 문장의 WAV를 이전 결과에서 재사용한다.
- 위 음성 생성 명령에 `-Manifest "$shots/live-scenes-final.json" -ReuseDir 'video/out/2026-12-08-heami-final'`을 추가한다. 여기서 `$shots`는 캡처 폴더의 절대 경로다. 렌더 명령의 네 번째 인수에도 동일한 JSON 경로를 준다. 대표 장면만 확인하려면 렌더 직전에 `$env:VIDEO_PREFLIGHT='1'`을 설정한다. 전체본은 그 값을 세션에서 지우고 다시 실행한다.

### 앱 화면 중심 편집본

트레일러와 과정 영상 모두 처음과 끝에 공개 앱 첫 화면을 사용한다. 새 장면 목록에는 캐릭터 연출을 배치하지 않는다. 앱의 행성 배경, 주아체 제목과 고운돋움 자막은 유지했다. 실제 캡처의 확대는 가로세로 비율을 보존한다. 짧은 전환을 제외하면 입력값·버튼·결과를 원본 색으로 표시한다.

`node video/app-focus-scenes.mjs $shots`는 확인된 캡처 폴더에서 `app-focus-scenes.json`을 만든다. 기존 파일을 보호하기 위해 이미 있으면 중단한다. 음성 준비 시 `-Manifest "$shots/app-focus-scenes.json" -ReuseDir 'video/out/2026-12-08-inquiry-live-v2'`를 사용하고 같은 JSON을 렌더 명령의 네 번째 인수로 전달한다. `VIDEO_PREFLIGHT=1`은 트레일러의 앱 첫 화면·AI 초안·PPTX 대표 프레임을 먼저 출력한다. 변경 근거는 [앱 화면 중심 편집 기록](../evidence/2026-12-08-video-app-focus.md)에 있다.

### 1080p 앱 캡처 편집본

2026-12-08 새 작업본은 `video/out/2026-12-08-app-focus-hd/`에 있다. 공개 앱은 Edge 1050×600 CSS 픽셀, DPR 2로 캡처했다. 브라우저가 저장한 2100×1200 PNG는 `screenshots/2026-12-08/live-app-hd/`에 있다. 화면에 사용하는 부분 캡처는 작업본의 `media/live/`에 있으며 기존 Heami WAV와 전후 비교 사진도 작업본에 보관했다.

아래는 저장소 루트에서 새 출력 폴더로 다시 렌더링하는 명령이다. 기존 1080p 작업본의 미디어를 재사용한다.

```powershell
$base = 'video/out/2026-12-08-app-focus-hd'
$out = 'video/out/app-focus-hd-rerender'
New-Item -ItemType Directory -Path $out -ErrorAction Stop
Copy-Item "$base/media" $out -Recurse
$tools = Join-Path $env:TEMP 'inquiry-remotion-tools'
$edge = Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'
$manifest = 'screenshots/2026-12-08/live-app-demo/app-focus-scenes.json'
$env:VIDEO_HD = '1'
$env:VIDEO_PREFLIGHT = '1'
node video/render-narrated.mjs $out $tools $edge $manifest
Remove-Item Env:VIDEO_PREFLIGHT
node video/render-narrated.mjs $out $tools $edge $manifest
$ffmpeg = Join-Path $tools 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe'
python video/verify-narrated.py $out $ffmpeg 1920x1080
Remove-Item Env:VIDEO_HD
```

1080p 미리보기는 트레일러의 앱 첫 화면·수업 조건·AI 결과를 각각 PNG와 2초 MP4로 출력한다. 최종 MP4는 24fps, PNG 중간 프레임, H.264 CRF 16을 사용한다. 기존 720p 소스의 선명도 진단, 실제 재캡처·AI 검증과 기존 기록의 재사용 범위는 [1080p 편집 기록](../evidence/2026-12-08-video-capture-hd.md)에 정리했다.

2026-12-09 이어서 확인한 새 버전 두 편의 전체 디코딩과 음성 대조가 통과했다. 과정 영상 큐 25개 프레임과 기존 전후 비교 세 쌍을 확인했다. 원래 캡처 해상도가 낮은 편집 필드·다운로드 완료 장면은 개선 폭에 한계가 있다. 전체 확인 결과와 남은 재생 확인 항목은 편집 기록의 이어서 확인 구역에 기록했다.
