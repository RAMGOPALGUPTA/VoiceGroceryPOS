"""Decode local browser recordings to Whisper's mono, 16 kHz float input."""

SAMPLE_RATE = 16000
MAX_SECONDS = 120


def decode_recording(path: str):
    # Keep optional audio libraries out of the inventory-only startup path.
    import av
    import numpy as np

    resampler = av.AudioResampler(format="flt", layout="mono", rate=SAMPLE_RATE)
    chunks = []
    samples = 0

    def collect(frame):
        nonlocal samples
        for output in resampler.resample(frame):
            samples += output.samples
            if samples > MAX_SECONDS * SAMPLE_RATE:
                raise ValueError("Record at most two minutes of speech.")
            chunks.append(output.to_ndarray().reshape(-1))

    # Avoid faster-whisper's file reader, which passes metadata_errors to
    # av.open even on PyAV releases that have removed that keyword.
    with av.open(path, mode="r") as source:
        if not source.streams.audio:
            raise ValueError("Recording has no audio track.")
        for frame in source.decode(audio=0):
            frame.pts = None
            collect(frame)
        collect(None)
    if not samples:
        raise ValueError("Recording contains no audio samples.")
    return np.concatenate(chunks)
