import json
import io
import math
import re
import subprocess
import sys
import wave
from array import array
from pathlib import Path

FPS = 24
RATE = 22050
STEP = 220
output, ffmpeg = map(Path, sys.argv[1:3])
resolution = sys.argv[3] if len(sys.argv) > 3 else "1280x720"
timelines = json.loads((output / "timelines.json").read_text(encoding="utf-8"))


def envelope(samples):
    return [math.sqrt(sum(value * value for value in samples[i:i + STEP]) / STEP)
            for i in range(0, len(samples) - STEP + 1, STEP)]


def run(*args):
    return subprocess.run([str(ffmpeg), *args], check=True, capture_output=True)


for film, scenes in timelines.items():
    mp4 = output / f"{film}-heami.mp4"
    # Remotion's bundled FFmpeg disables the default wrapped_avframe encoder.
    # Select enabled rawvideo/PCM encoders explicitly so the null muxer can
    # consume every decoded frame and audio sample instead of failing at setup.
    check = run("-hide_banner", "-xerror", "-i", str(mp4),
                "-map", "0:v:0", "-map", "0:a:0",
                "-c:v", "rawvideo", "-c:a", "pcm_s16le", "-f", "null", "-")
    log = check.stderr.decode(errors="replace")
    assert re.search(r"Video: h264.*" + re.escape(resolution), log) and "Audio: aac" in log
    match = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", log)
    hours, minutes, seconds = map(float, match.groups())
    length = hours * 3600 + minutes * 60 + seconds
    expected_length = sum(scene["duration"] for scene in scenes) / FPS
    assert abs(length - expected_length) < 0.10

    decoded_audio = run("-v", "error", "-i", str(mp4), "-map", "0:a:0",
                        "-ar", str(RATE), "-ac", "1", "-c:a", "pcm_s16le",
                        "-f", "wav", "-").stdout
    with wave.open(io.BytesIO(decoded_audio), "rb") as wav:
        assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (RATE, 1, 2)
        samples = array("h")
        samples.frombytes(wav.readframes(wav.getnframes()))
    count = 0
    max_offset = 0
    for scene in scenes:
        for cue in scene["cues"]:
            with wave.open(str(output / "media" / cue["audio"])) as wav:
                assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (RATE, 1, 2)
                reference = envelope(array("h", wav.readframes(wav.getnframes())))
            start = round((scene["from"] + cue["from"]) * RATE / FPS)
            active = [i for i, value in enumerate(reference) if value > max(reference) * 0.04]
            scale = sum(reference[i] ** 2 for i in active)
            assert scale > 0
            candidates = []
            for shift in range(-4, 5):
                origin = start + shift * STEP
                measured = envelope(samples[origin:origin + len(reference) * STEP])
                if len(measured) != len(reference):
                    continue
                magnitude = sum(measured[i] ** 2 for i in active)
                if magnitude:
                    score = sum(reference[i] * measured[i] for i in active) / math.sqrt(scale * magnitude)
                    candidates.append((score, shift, measured))
            score, shift, measured = max(candidates, key=lambda result: result[0])
            assert score > 0.9, (cue["audio"], score)
            tail = active[-min(12, len(active)):]
            assert sum(measured[i] ** 2 for i in tail) > 0.3 * sum(reference[i] ** 2 for i in tail), cue["audio"]
            max_offset = max(max_offset, abs(shift))
            count += 1
    print(f"{film}: {length:.2f}s, {mp4.stat().st_size} bytes, {count} matched cues, "
          f"max audio displacement {max_offset * STEP / RATE * 1000:.0f} ms")
