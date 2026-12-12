"""Render the seven spoken blocks, deriving cue times from actual audio."""
import json, re, wave
from pathlib import Path
from piper_tts import PiperVoice, SynthesisConfig

out = Path('../../demo')
out.mkdir(exist_ok=True)
script = Path('../../PREVIEW-SCRIPT.md').read_text()
blocks = re.findall(r'^> (.+)$', script, re.M)
if len(blocks) != 7:
    raise SystemExit('Expected seven single-line narration blockquotes. See the demo-video skill.')
voice = PiperVoice.load('.venv/en_US-lessac-medium.onnx')
rate = voice.config.sample_rate
cues = []
def stamp(t):
    ms = round(1000*t)
    return f'00:{ms//60000:02}:{ms//1000%60:02},{ms%1000:03}'

with wave.open(str(out/'narration.wav'), 'wb') as wav:
    wav.setparams((1,2,rate,0,'NONE','NONE'))
    def silence(seconds):
        wav.writeframes(bytes(2*round(rate*seconds)))
    silence(.45)
    for scene, block in enumerate(blocks):
        for sentence in re.split(r'(?<=[.?!]) +', block):
            start = wav.tell()/rate
            spoken = sentence.replace('Tavily', 'Tav uh lee').replace('’', "'")
            for chunk in voice.synthesize(spoken, SynthesisConfig(length_scale=1.04)):
                wav.writeframes(chunk.audio_int16_bytes)
            end = wav.tell()/rate
            words = sentence.split()
            n = max(1,(len(words)+9)//10)
            for j in range(n):
                cues.append(dict(scene=scene, start=start+(end-start)*j/n, end=start+(end-start)*(j+1)/n,
                                 text=' '.join(words[len(words)*j//n:len(words)*(j+1)//n])))
            silence(.13)
        silence(.45)
    silence(.7)
    duration = wav.tell()/rate
(out/'timeline.json').write_text(json.dumps(dict(cues=cues,duration=duration)))
(out/'subtitles.srt').write_text(''.join(f"{i}\n{stamp(c['start'])} --> {stamp(c['end'])}\n{c['text']}\n\n" for i,c in enumerate(cues,1)))
print(f'Narration: {duration:.1f} seconds')
