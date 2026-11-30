"""Local Indic Tiny TTS inference. Text arrives on stdin; WAV leaves on stdout."""
import io
import sys
import wave
import numpy as np

sys.path.insert(0, "/models/gujarati-tts")
from indic_tiny_tts import TinyTTSOnnx

model = TinyTTSOnnx.from_pretrained("/models/gujarati-tts", threads=2)
audio = model.synthesize(sys.stdin.read(), voice="female")
buffer = io.BytesIO()
with wave.open(buffer, "wb") as output:
    output.setnchannels(1)
    output.setsampwidth(2)
    output.setframerate(model.sample_rate)
    output.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
sys.stdout.buffer.write(buffer.getvalue())
