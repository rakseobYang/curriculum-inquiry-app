import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [outputArg, toolsArg, browserExecutable, manifestArg] = process.argv.slice(2);
if (!outputArg || !toolsArg || !browserExecutable) {
  throw new Error('Usage: node video/render-narrated.mjs <output directory> <Remotion tools directory> <Edge executable>');
}
const output = resolve(outputArg);
const tools = resolve(toolsArg);
const require = createRequire(join(tools, 'package.json'));
const { bundle } = require('@remotion/bundler');
const { renderMedia, renderStill, selectComposition } = require('@remotion/renderer');
const media = join(output, 'media');
const fps = 24;
const hd = process.env.VIDEO_HD === '1';
const sharp = hd ? createRequire(import.meta.url)('sharp') : undefined;
const quality = hd ? {scale: 1.5, imageFormat: 'png', crf: 16, x264Preset: 'fast', pixelFormat: 'yuv420p'} : {};
const source = JSON.parse(await readFile(manifestArg ?? new URL('./narrated-scenes.json', import.meta.url), 'utf8'));
await copyFile(new URL('../public/discovery-world.jpg', import.meta.url), join(media, 'discovery-world.jpg'));
await mkdir(join(media, 'fonts'), {recursive: true});
for (const name of ['GowunDodum-Regular.woff2', 'OFL-GowunDodum.txt']) {
  await copyFile(new URL(`../public/fonts/${name}`, import.meta.url), join(media, 'fonts', name));
}
for (const [name, target] of [['Jua-Regular.ttf', 'Jua-Regular.ttf'], ['OFL.txt', 'OFL-Jua.txt']]) {
  await copyFile(new URL(`./assets/jua/${name}`, import.meta.url), join(media, 'fonts', target));
}

function waveSeconds(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Expected a RIFF WAVE file');
  }
  let bytesPerSecond = 0;
  let dataBytes = 0;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const length = bytes.readUInt32LE(offset + 4);
    const type = bytes.toString('ascii', offset, offset + 4);
    if (type === 'fmt ' && length >= 16) bytesPerSecond = bytes.readUInt32LE(offset + 16);
    if (type === 'data') dataBytes = length;
    offset += 8 + length + length % 2;
    if (offset > bytes.length + 1) throw new Error('Incomplete WAVE data');
  }
  if (!bytesPerSecond || !dataBytes) throw new Error('Empty or invalid WAVE file');
  return dataBytes / bytesPerSecond;
}

const films = {};
for (const [id, scenes] of Object.entries(source)) {
  const outputLocation = join(output, `${id}-heami.mp4`);
  if (await access(outputLocation).then(() => true, () => false)) throw new Error(`Output exists: ${outputLocation}`);
  let from = 0;
  films[id] = [];
  for (const [index, scene] of scenes.entries()) {
    let offset = 7;
    const cues = [];
    for (const [line, text] of scene.lines.entries()) {
      const audio = `audio/${id}-${index}-${line}.wav`;
      const seconds = waveSeconds(await readFile(join(media, audio)));
      const duration = Math.ceil(seconds * fps) + 3;
      cues.push({from: offset, duration, seconds, text, audio});
      offset += duration + 3;
    }
    const images = (scene.screens ?? []).map((_, i) => `screens/${id}-${index}-${i}.png`);
    await Promise.all([...images, ...(scene.live ?? [])].map(image => access(join(media, image))));
    const duration = offset + 9;
    const captureSizes = hd ? Object.fromEntries(await Promise.all((scene.live ?? []).map(async image => {
      const {width, height} = await sharp(join(media, image)).metadata();
      return [image, {width, height}];
    }))) : undefined;
    films[id].push({...scene, from, duration, cues, images, captureSizes, mobile: scene.screens?.[0].includes('360-')});
    from += duration;
  }
  const [min, max] = id === 'trailer' ? [30, 60] : [120, 180];
  if (from / fps < min || from / fps > max) throw new Error(`${id} is ${from / fps}s, expected ${min}–${max}s`);
  console.log(`${id}: ${from / fps}s`);
}
await writeFile(join(output, 'timelines.json'), JSON.stringify(films, null, 2));
const serveUrl = await bundle({
  entryPoint: fileURLToPath(new URL('./narrated-entry.jsx', import.meta.url)),
  publicDir: media,
  webpackOverride: config => ({...config, resolve: {...config.resolve, modules: [join(tools, 'node_modules'), ...(config.resolve?.modules ?? ['node_modules'])]}}),
});
for (const [id, scenes] of Object.entries(films)) {
  const inputProps = {scenes, film: id};
  const composition = await selectComposition({id, serveUrl, inputProps, browserExecutable});
  if (process.env.VIDEO_PREFLIGHT === '1') {
    if (hd) {
      if (id !== 'trailer') continue;
      for (const [name, sceneIndex, cueIndex] of [['home', 0, 0], ['conditions', 1, 1], ['result', 2, 1]]) {
        const scene = scenes[sceneIndex];
        const cue = scene.cues[cueIndex];
        const start = scene.from + cue.from;
        const options = {composition, serveUrl, inputProps, browserExecutable};
        await renderStill({...options, scale: quality.scale, frame: start + 12, output: join(output, `proof-${name}.png`)});
        await renderMedia({...options, ...quality, codec: 'h264', concurrency: 2, muted: true,
          frameRange: [start, start + Math.min(47, cue.duration - 1)], outputLocation: join(output, `proof-${name}.mp4`)});
      }
      continue;
    }
    const previews = scenes.some(scene => scene.preview) ? scenes.filter(scene => scene.preview) :
      scenes.filter(scene => scene.animation || scene.live?.length);
    for (const [index, scene] of previews.entries()) {
      const options = {composition, serveUrl, inputProps, browserExecutable};
      const prefix = join(output, `${id}-preview-${index + 1}`);
      const cue = scene.cues[(scene.previewCue ?? 0)] ?? scene.cues[0];
      await renderStill({...options, frame: scene.from + cue.from + Math.min(12, cue.duration - 1), output: prefix + '.png'});
      if (scene.animation) {
        await renderMedia({...options, codec:'h264', audioCodec:'aac', concurrency:2,
          frameRange:[scene.from, scene.from + Math.min(71, scene.duration - 1)], outputLocation:prefix + '.mp4'});
      }
    }
    continue;
  }
  await renderMedia({composition, serveUrl, inputProps, browserExecutable, codec: 'h264', audioCodec: 'aac',
    ...quality, concurrency: 2, outputLocation: join(output, `${id}-heami.mp4`)});
  console.log(`Rendered ${id}`);
}
