"""Exercise actual demuxing and resampling even without downloaded model weights."""

import wave
from types import SimpleNamespace

import av
import numpy as np
import pytest

from app.services import voice
from app.services.audio import decode_recording


@pytest.mark.parametrize("kind", ["webm", "wav"])
def test_audio_reaches_inference_as_pcm(tmp_path, monkeypatch, kind):
    path = tmp_path / f"speech.{kind}"
    rate = 48000
    tone = (np.sin(np.arange(rate) * 2 * np.pi * 440 / rate) * 12000).astype("int16")
    if kind == "wav":
        with wave.open(str(path), "wb") as stream:
            stream.setparams((1, 2, rate, 0, "NONE", ""))
            stream.writeframes(tone.tobytes())
    else:
        with av.open(str(path), "w") as container:
            track = container.add_stream("libopus", rate=rate)
            track.codec_context.layout = "stereo"
            frame = av.AudioFrame.from_ndarray(
                np.stack([tone, tone]), format="s16p", layout="stereo"
            )
            frame.sample_rate = rate
            for packet in track.encode(frame) + track.encode(None):
                container.mux(packet)

    def transcribe(samples, **kwargs):
        assert samples.shape == (16000,)
        assert samples.dtype == np.float32
        assert 0.1 < np.max(samples) < 1
        return [SimpleNamespace(text=" rice ")], SimpleNamespace(
            language="en", language_probability=1
        )

    monkeypatch.setattr(voice, "_load_model", lambda: SimpleNamespace(transcribe=transcribe))
    assert voice.transcribe_file(str(path))["text"] == "rice"


def test_bad_recording(tmp_path):
    path = tmp_path / "bad.webm"
    path.write_bytes(b"invalid audio")
    with pytest.raises(ValueError):
        decode_recording(str(path))


def test_runtime_opts_out_before_model_creation(monkeypatch, tmp_path):
    import os
    import sys

    events = []

    def fake_model(path, **kwargs):
        assert kwargs["local_files_only"]
        assert os.environ["HF_HUB_OFFLINE"] == "1"
        assert os.environ["HF_HUB_DISABLE_TELEMETRY"] == "1"
        events.append("model")
        return object()

    monkeypatch.setattr(voice, "_MODEL", None)
    monkeypatch.setattr(
        voice, "voice_status", lambda: dict(package_available=True, model_available=True)
    )
    monkeypatch.setenv("VOICE_MODEL_PATH", str(tmp_path))
    monkeypatch.setenv("HF_HUB_OFFLINE", "0")
    monkeypatch.setenv("HF_HUB_DISABLE_TELEMETRY", "0")
    monkeypatch.setitem(
        sys.modules,
        "onnxruntime",
        SimpleNamespace(disable_telemetry_events=lambda: events.append("disabled")),
    )
    monkeypatch.setitem(sys.modules, "faster_whisper", SimpleNamespace(WhisperModel=fake_model))
    voice._load_model()
    assert events == ["disabled", "model"]
