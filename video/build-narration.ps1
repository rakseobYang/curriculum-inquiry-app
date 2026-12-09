param([Parameter(Mandatory=$true)][string]$OutputDir, [string]$Manifest, [string]$ReuseDir)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repo = Split-Path $PSScriptRoot
if (!$Manifest) { $Manifest = Join-Path $PSScriptRoot 'narrated-scenes.json' }
$scenes = Get-Content -Raw -Encoding UTF8 $Manifest | ConvertFrom-Json
$reuse = @{}
if ($ReuseDir) {
    $previous = Get-Content -Raw -Encoding UTF8 (Join-Path $ReuseDir 'timelines.json') | ConvertFrom-Json
    foreach ($group in $previous.PSObject.Properties) {
        foreach ($oldScene in $group.Value) {
            foreach ($cue in $oldScene.cues) { $reuse[$cue.text] = Join-Path "$ReuseDir/media" $cue.audio }
        }
    }
}
$media = Join-Path $OutputDir 'media'
if (Test-Path -LiteralPath $OutputDir) { throw "Choose a new output directory: $OutputDir" }
New-Item -ItemType Directory -Path "$media/audio", "$media/screens", "$media/live" -Force | Out-Null
$voice = $null
try {
    foreach ($group in $scenes.PSObject.Properties) {
        for ($i = 0; $i -lt $group.Value.Count; $i++) {
            $scene = $group.Value[$i]
            for ($j = 0; $j -lt $scene.lines.Count; $j++) {
                $file = Join-Path $media "audio/$($group.Name)-$i-$j.wav"
                if ($reuse.ContainsKey($scene.lines[$j])) {
                    Copy-Item -LiteralPath $reuse[$scene.lines[$j]] -Destination $file
                    continue
                }
                if (!$voice) {
                    $voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
                    $voice.SelectVoice('Microsoft Heami Desktop')
                    $voice.Rate = 0
                    $voice.Volume = 100
                }
                $voice.SetOutputToWaveFile($file)
                try { $voice.Speak($scene.lines[$j]) }
                finally { $voice.SetOutputToNull() }
            }
            for ($j = 0; $scene.screens -and $j -lt $scene.screens.Count; $j++) {
                Copy-Item -LiteralPath (Join-Path "$repo/screenshots" $scene.screens[$j]) -Destination "$media/screens/$($group.Name)-$i-$j.png"
            }
            foreach ($capture in $scene.live) {
                $fileName = Split-Path $capture -Leaf
                Copy-Item -LiteralPath (Join-Path (Split-Path $Manifest) $fileName) -Destination "$media/live/$fileName"
            }
        }
    }
} finally { if ($voice) { $voice.Dispose() } }
