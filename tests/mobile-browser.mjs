import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { lessonSections } from '../lib/lesson-schema.ts';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const width = Number(process.env.MOBILE_TEST_WIDTH ?? 360);
try {
  const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true,
    hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const workerRequests = [];
  let turnstileScriptAttempts = 0;
  let releaseFirstRequest;
  const firstRequest = new Promise(resolve => { releaseFirstRequest = resolve; });
  const draft = {
    ...Object.fromEntries(Object.keys(lessonSections).map(key => [key, '가상 응답 검증용 초안'])),
    phases: [{ activity: '학생이 관찰 조건과 결과를 기록합니다.', minutes: 15 },
      { activity: '관찰 근거로 설명하고 새 상황에 적용합니다.', minutes: 30 }],
    recordingTable: { columns: Array.from({ length: 5 }, (_, i) =>
      `긴 기록 항목 ${i + 1} · 관찰 조건과 측정 결과를 비교해 기록하기`), rowCount: 8 },
  };
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js**', route => {
    if (++turnstileScriptAttempts === 1) return route.abort('failed');
    return route.fulfill({
    status: 200,
    contentType: 'text/javascript',
    body: `(() => {
      let saved;
      let serial = 0;
      window.turnstile = {
        render(target, options) {
          saved = options;
          const label = document.createElement('span');
          label.textContent = '가상 Turnstile 확인';
          target.appendChild(label);
          queueMicrotask(() => options.callback('virtual-turnstile-token-' + (++serial)));
          return 'virtual-widget';
        },
        reset() { queueMicrotask(() => saved?.callback('virtual-turnstile-token-' + (++serial))); },
        remove() {},
      };
    })();`,
    });
  });
  await page.route('https://worker.example.invalid/**', async route => {
    const request = route.request();
    const headers = { 'access-control-allow-origin': request.headers().origin,
      'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'Content-Type',
      'content-type': 'application/json' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const body = request.postDataJSON();
    workerRequests.push(body);
    assert.equal(body.standardCode, '[9과01-01]');
    assert.equal(body.turnstileToken.includes('virtual-turnstile-token-'), true);
    assert.equal(Object.hasOwn(body, 'evidenceId'), false);
    if (workerRequests.length === 1) {
      await firstRequest;
      return route.fulfill({ status: 502, headers, body: JSON.stringify({ status: 'model-unavailable' }) });
    }
    if (workerRequests.length === 3) return route.abort('failed');
    return route.fulfill({ status: 200, headers, body: JSON.stringify({
      status: 'generated', generationMode: 'official-curriculum-only', alignmentStatus: 'teacher-review',
      officialStandard: { code: '[9과01-01]', official_text: '가상 검사에서는 실서비스 API를 호출하지 않았습니다.',
        official_source: '가상 출처 https://example.invalid/standard' },
      designedLesson: { lesson: body.lesson, total: body.totalLessons }, plannedMinutes: body.minutes,
      plannedEquipment: body.equipment, plannedClassConditions: body.studentConditions,
      draft, references: [],
    }) });
  });

  await page.goto(process.env.BROWSER_TEST_URL);
  await page.getByRole('heading', { name: '과학 탐구 수업 설계기' }).waitFor();
  await page.getByText(/저장한 수업안은 이 브라우저의 IndexedDB에만/).waitFor();
  await page.getByText('아직 이 브라우저에 저장된 수업안이 없습니다.').waitFor();
  assert.equal(await page.getByLabel('교사 이메일').count(), 0, 'the app opens without login');
  assert.equal(await page.getByRole('heading', { name: '내 수업안 · 이 브라우저' }).count(), 1);

  const workerUrl = await page.evaluate(() => [...document.scripts].map(script => script.src)
    .find(src => src.includes('/curriculum-inquiry-app/_next/')));
  assert.ok(workerUrl, 'static asset URLs include the GitHub Pages subpath');
  const standardSearch = page.getByLabel('성취기준 검색');
  await standardSearch.fill('없는 기준');
  await page.getByText('검색 결과가 없습니다.').waitFor();
  await standardSearch.fill('9과01-01');
  const standardSelect = page.getByLabel('2022 개정 중학교 과학 성취기준');
  await standardSelect.selectOption('[9과01-01]');
  await page.getByText('교육과정 공식 원문 · 2022 개정').waitFor();
  await page.getByText('교과서 연계 미확인').first().waitFor();
  await page.getByText(/과학 3 자료는 2015 개정 참고 자료/).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const generate = page.getByRole('button', { name: '교육과정 기반 AI 초안 생성' });
  await page.getByRole('alert').getByText(/보안 확인을 불러오지 못했습니다/).waitFor();
  await page.getByLabel('학급 조건').fill('4명씩 모둠');
  assert.equal(await generate.isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: '기본 수업안 만들기' }).count(), 0);
  await page.getByRole('button', { name: '보안 확인 다시 시도' }).click();
  assert.equal(await page.getByLabel('학급 조건').inputValue(), '4명씩 모둠');
  assert.equal(workerRequests.length, 0);
  await page.waitForFunction(() => [...document.querySelectorAll('button')]
    .some(button => button.textContent?.includes('교육과정 기반 AI 초안 생성') && !button.disabled));
  await page.getByLabel('설계할 차시').fill('2');
  await page.getByLabel('전체 차시').fill('4');
  await page.getByLabel('수업 시간(분)').fill('45');
  const equipment = page.getByLabel('탐구 준비물');
  await page.getByRole('radio', { name: /관찰 영상을 편집/ }).check();
  assert.match(await equipment.inputValue(), /관찰 기록지/);
  await equipment.fill('온도계');
  await page.getByLabel('학급 조건').fill('4명씩 모둠');
  const requestInput = page.getByLabel('수업 요청 (선택)');
  await page.getByText('상세 작성법과 예시 보기').click();
  await page.getByRole('button', { name: '예시 복사' }).click();
  await page.getByText(/구체적인 예시를 복사했습니다/).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /발표자 노트로 분리/u);
  await requestInput.fill('기존 입력은 유지해야 합니다.');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: '작성 틀 넣기' }).click();
  assert.equal(await requestInput.inputValue(), '기존 입력은 유지해야 합니다.');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '작성 틀 넣기' }).click();
  assert.match(await requestInput.inputValue(), /학생 수준·선수학습:/u);
  assert.equal(await requestInput.evaluate(el => document.activeElement === el), true);
  assert.equal(workerRequests.length, 0);
  await requestInput.fill('수업 시간: 50분');
  await generate.click();
  await page.getByRole('alert').getByText(/50분과 입력한 수업 시간 45분이 다릅니다/).waitFor();
  assert.equal(workerRequests.length, 0);
  const requestText = '학생이 직접 할 탐구: 같은 조건에서 반복 관찰하세요.\nPPT에 필요한 시각 자료: 빈 기록표';
  await requestInput.fill(requestText);

  await page.getByLabel('수업 시간(분)').fill('');
  await generate.click();
  await page.getByRole('alert').getByText(/수업 시간 값을 입력/).waitFor();
  assert.equal(await page.getByLabel('수업 시간(분)').evaluate(el => document.activeElement === el), true);
  assert.equal(workerRequests.length, 0);
  await page.getByLabel('수업 시간(분)').fill('45');
  await generate.click();
  await page.getByText(/AI가 수업안 초안을 만드는 중/).waitFor();
  assert.equal(await page.getByRole('button', { name: '실제 AI 생성 중…' }).isDisabled(), true);
  releaseFirstRequest();
  await page.getByRole('alert').getByText(/가짜 응답으로 대체하지 않았습니다/).waitFor();
  assert.equal(workerRequests.length, 1, 'first virtual response reports model failure without fallback');
  await generate.click();
  await page.getByText('실제 AI 초안입니다. 공식 교육과정 기반이며 교과서와 연계하지 않았습니다.').waitFor();
  assert.equal(workerRequests.length, 2);
  assert.notEqual(workerRequests[0].turnstileToken, workerRequests[1].turnstileToken);
  assert.equal(workerRequests[1].lesson, 2);
  assert.equal(workerRequests[1].totalLessons, 4);
  assert.equal(workerRequests[1].lessonRequest, requestText);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  const objective = page.getByLabel('학습 목표', { exact: true });
  const contentCheck = page.getByRole('checkbox', { name: /성취기준과 학습 목표의 연결/ });
  const reviewSection = page.getByRole('region', { name: '교사 검토 항목' });
  await page.getByText(/AI 생성 초안 · 교사 수정 없음/).waitFor();
  await page.getByText('성취기준과 근거 범위 보기').click();
  await page.getByText(/2022 개정 성취기준 공식 원문/).waitFor();
  await contentCheck.check();
  assert.equal(await contentCheck.isChecked(), true, 'the teacher review checkbox can be selected');
  await objective.fill('교사가 수정한 목표');
  const record = page.getByRole('region', { name: '관찰·측정 기록표 편집' });
  await page.keyboard.press('Tab');
  await record.focus();
  assert.equal(await record.evaluate(el => getComputedStyle(el).outlineWidth), '3px');
  const tableWidths = await record.evaluate(el => {
    el.scrollLeft = el.scrollWidth;
    return { scroll: el.scrollLeft, fifth: el.querySelectorAll('textarea').length };
  });
  assert.ok(tableWidths.scroll > 0);
  assert.equal(tableWidths.fifth, 5);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.equal(await page.getByRole('region', { name: '학생 활동지 관찰 기록표' }).locator('tbody tr').count(), 8);
  page.once('dialog', dialog => dialog.accept());
  await generate.click();
  await page.getByRole('alert').getByText(/AI 서버에 연결하지 못했습니다/).waitFor();
  assert.equal(await objective.inputValue(), '교사가 수정한 목표');
  assert.equal(await equipment.inputValue(), '온도계');
  assert.equal(await requestInput.inputValue(), requestText);
  await page.waitForFunction(() => {
    const input = [...document.querySelectorAll('input[type="checkbox"]')]
      .find(element => element.parentElement?.textContent?.includes('성취기준과 학습 목표의 연결'));
    return input instanceof HTMLInputElement && !input.checked;
  });
  await page.getByLabel('기록표 열 2').fill('관찰 자료');
  await page.getByLabel('기록표 빈 행 수').selectOption('4');
  const save = page.getByRole('button', { name: '수업안 저장' });
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put;
      throw new DOMException('Mocked storage failure', 'QuotaExceededError');
    };
  });
  await save.click();
  await page.getByRole('alert').getByText(/사이트 저장 권한과 여유 공간/).waitFor();
  assert.equal(await objective.inputValue(), '교사가 수정한 목표');
  await save.click();
  await page.getByText('이 브라우저에 수업안을 저장했습니다.').waitFor();
  await page.getByLabel('수업안 제목').fill('저장·백업 검증 수업안');
  for (const checkbox of await reviewSection.getByRole('checkbox').all()) await checkbox.check();
  await reviewSection.getByRole('status').getByText(/교사 검토 완료.*5\/5/).waitFor();
  await page.getByRole('button', { name: '수업안 수정 저장' }).click();
  await page.getByText('이 브라우저에 수업안을 저장했습니다.').waitFor();
  await page.reload();
  await page.getByRole('button', { name: '열기', exact: true }).waitFor();
  await page.getByLabel('저장한 수업안 검색').fill('없는 제목');
  await page.getByText('검색 결과가 없습니다.').waitFor();
  await page.getByLabel('저장한 수업안 검색').fill('저장·백업');
  await standardSearch.fill('없는 기준');
  await page.getByRole('button', { name: '열기', exact: true }).click();
  await page.getByText('브라우저에 저장된 수업안을 열었습니다.').waitFor();
  assert.equal(await standardSelect.inputValue(), '[9과01-01]');
  assert.equal(await standardSearch.inputValue(), '');
  assert.equal(await page.getByLabel('설계할 차시').inputValue(), '2');
  assert.equal(await page.getByLabel('전체 차시').inputValue(), '4');
  assert.equal(await page.getByLabel('수업 시간(분)').inputValue(), '45');
  assert.equal(await page.getByLabel('학급 조건').inputValue(), '4명씩 모둠');
  assert.equal(await equipment.inputValue(), '온도계');
  await reviewSection.getByRole('status').getByText(/교사 검토 완료.*5\/5/).waitFor();
  assert.equal(await objective.inputValue(), '교사가 수정한 목표');
  const teacherSheet = page.getByRole('region', { name: '교사용 활동지 초안' });
  const studentSheet = page.getByRole('region', { name: '학생용 활동지 초안' });
  await teacherSheet.getByText(/교사가 수정한 목표/).waitFor();
  await studentSheet.getByText('활동 방법').waitFor();
  assert.equal(await studentSheet.locator('tbody tr').count(), 4);
  assert.equal(await studentSheet.getByText(/교사가 수정한 목표/).count(), 0);
  assert.equal(await page.getByLabel('기록표 열 2').inputValue(), '관찰 자료');

  await mkdir('test-results', { recursive: true });
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: '백업 다운로드' }).click();
  const download = await downloadEvent;
  const backupPath = 'test-results/virtual-browser-backup.json';
  await download.saveAs(backupPath);
  assert.match(download.suggestedFilename(), /curriculum-inquiry-backup-.*\.json/u);
  const deleteDialog = page.waitForEvent('dialog').then(dialog => dialog.accept());
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await deleteDialog;
  await page.getByText('아직 이 브라우저에 저장된 수업안이 없습니다.').waitFor();
  const restoreDialog = page.waitForEvent('dialog').then(dialog => dialog.accept());
  await page.getByLabel('백업 복원').setInputFiles(backupPath);
  await restoreDialog;
  await page.getByText('1개 수업안을 이 브라우저에 복원했습니다.').waitFor();
  await page.getByRole('button', { name: '열기', exact: true }).click();
  await reviewSection.getByRole('status').getByText(/교사 검토 완료.*5\/5/).waitFor();

  const studentLink = page.getByRole('link', { name: '학생 탐구 활동실 열기' });
  assert.match(await studentLink.getAttribute('href'), /mode=video/);
  const student = await context.newPage();
  await student.goto(new URL(await studentLink.getAttribute('href'), page.url()).href);
  await student.getByRole('heading', { name: '학생 탐구 활동실' }).waitFor();
  const videoInput = student.getByLabel('관찰 영상 파일');
  await videoInput.waitFor();
  assert.equal(await student.getByLabel('성취기준', { exact: true }).inputValue(), '[9과01-01]');
  await videoInput.setInputFiles('tests/fixtures/inquiry-video.webm');
  await student.waitForFunction(() => Number(document.querySelector('video')?.duration) >= 0.7, null, { timeout: 5000 })
    .catch(async () => assert.fail(await student.locator('video').evaluate(v => JSON.stringify({
      ready: v.readyState, error: v.error?.message, duration: String(v.duration),
    }))));
  await student.getByLabel('시작 초').fill('0.1');
  await student.getByLabel('끝 초').fill('0.7');
  await student.getByLabel('관찰 근거 자막').fill('색이 바뀐다');
  await student.getByRole('button', { name: '자막 영상 만들기' }).click();
  const editedVideo = student.getByRole('link', { name: '편집 영상 내려받기' });
  await editedVideo.waitFor();
  assert.ok(await editedVideo.evaluate(async link => (await (await fetch(link.href)).blob()).size > 0));
  await student.getByLabel('활동 도구').selectOption('graph');
  await student.getByLabel('1번 조건').fill('1');
  await student.getByLabel('1번 관찰값').fill('4');
  await student.getByLabel('2번 조건').fill('2');
  await student.getByLabel('2번 관찰값').fill('7');
  assert.equal(await student.locator('.student-chart circle').count(), 2);
  assert.match(decodeURIComponent(await student.getByRole('link', { name: /측정값 CSV/ }).getAttribute('href')), /2,7/);
  assert.equal(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  console.log(`Student activity at ${width}px: saved direction, shared standard, trimmed captioned WebM, graph and CSV passed`);
  await student.close();

  await objective.fill('저장하지 않은 최신 PPT 학습 목표');
  await reviewSection.getByRole('status').getByText(/교사 검토 필요.*0\/5/).waitFor();
  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = function (blob) {
      if (blob.type.includes('presentationml')) {
        URL.createObjectURL = create;
        throw new Error('Mocked PPTX download failure');
      }
      return create.call(URL, blob);
    };
  });
  await page.getByRole('button', { name: 'Microsoft PowerPoint용 PPT 만들기' }).click();
  await page.getByRole('alert').getByText(/PPTX 파일을 만들지 못했습니다/).waitFor();
  assert.equal(await objective.inputValue(), '저장하지 않은 최신 PPT 학습 목표');
  const pptDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Microsoft PowerPoint용 PPT 만들기' }).click();
  const ppt = await pptDownload;
  assert.match(ppt.suggestedFilename(), /\.pptx$/u);
  await ppt.saveAs('test-results/lesson-ppt-fixture.pptx');
  const office = await JSZip.loadAsync(await readFile('test-results/lesson-ppt-fixture.pptx'));
  const officeSlides = await Promise.all(office.file(/^ppt\/slides\/slide\d+\.xml$/u).map(file => file.async('string')));
  assert.ok(officeSlides.some(xml => xml.includes('저장하지 않은 최신 PPT 학습 목표')));
  assert.ok(officeSlides[0].includes('111E38'));
  const coverNotes = await office.file('ppt/notesSlides/notesSlide1.xml').async('string');
  for (const marker of ['공식 교육과정 성취기준', '출처:', '교과서 연계 미확인', '교사 검토 필요 (0/5)', 'AI 생성 초안 · 교사 수정']) {
    assert.ok(coverNotes.includes(marker), marker);
    assert.ok(!officeSlides.some(xml => xml.includes(marker)));
  }
  assert.ok(officeSlides.every(xml => xml.includes('<p:fade/>')));
  await page.getByLabel('PPT 디자인').selectOption('nature');
  const canvaEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Canva용 PPT 만들기' }).click();
  const canvaFile = await canvaEvent;
  assert.match(canvaFile.suggestedFilename(), /-Canva\.pptx$/u);
  await canvaFile.saveAs('test-results/lesson-canva-fixture.pptx');
  const canva = await JSZip.loadAsync(await readFile('test-results/lesson-canva-fixture.pptx'));
  const canvaSlides = await Promise.all(canva.file(/^ppt\/slides\/slide\d+\.xml$/u).map(file => file.async('string')));
  assert.ok(canvaSlides.some(xml => xml.includes('저장하지 않은 최신 PPT 학습 목표')));
  assert.ok(canvaSlides[0].includes('FAF1E0'));
  assert.ok(canvaSlides.some(xml => xml.includes('교사용 안내 · 근거와 검토')));
  assert.ok(canvaSlides.some(xml => xml.includes('교사 검토 필요 (0/5)')));
  assert.ok(canvaSlides.every(xml => !xml.includes('<p:fade/>')));
  await objective.fill('교사가 수정한 목표');
  await page.emulateMedia({ media: 'print' });
  await reviewSection.getByRole('status').getByText(/교사 검토 필요/).waitFor();
  await page.locator('.review-warning').getByText(/교과서 연계 미확인/).waitFor();
  await page.locator('.print-content').filter({ hasText: '교사가 수정한 목표' }).waitFor();
  const pdf = await page.pdf({ path: 'test-results/mobile-fixture.pdf', format: 'A4' });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  const legacy = JSON.parse(await readFile(backupPath, 'utf8'));
  const oldEditor = legacy.plans[0].editorState;
  delete oldEditor.teacherEdited;
  delete oldEditor.reviewVersion;
  delete oldEditor.result.generationMode;
  await page.emulateMedia({ media: 'screen' });
  await page.reload();
  page.once('dialog', dialog => dialog.accept());
  await page.getByLabel('백업 복원').setInputFiles({
    name: 'legacy-synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)),
  });
  await page.getByText('1개 수업안을 이 브라우저에 복원했습니다.').waitFor();
  await page.getByRole('button', { name: '열기', exact: true }).click();
  await page.getByText('생성 방식 확인 필요 · 수정 여부 확인 필요').waitFor();
  await reviewSection.getByRole('status').getByText(/교사 검토 필요.*0\/5/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Microsoft PowerPoint용 PPT 만들기' }).isEnabled(), true);

  console.log(`Edge ${width}px: no-login entry, standard search, scrollable table, simulated failures and input retention, IndexedDB CRUD, backup/restore, print, and PPTX passed`);
  await context.close();
} finally {
  await browser.close();
}
