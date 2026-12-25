import { useEffect, useState, useRef } from "react";
import { api } from "../lib/api";

export function useVoice(voiceReady: boolean, setError: (message: string) => void) {
  const [recording, setRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceEditable, setVoiceEditable] = useState("");
  const [voiceHelp, setVoiceHelp] = useState("");
  const [voiceMatchBusy, setVoiceMatchBusy] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const [voiceResult, setVoiceResult] = useState<{
    transcript: string;
    unmatched_text?: string;
    items: {
      product_id: number;
      name: string;
      quantity: string;
      unit: string;
      selling_price: string;
      confidence: number;
    }[];
  } | null>(null);
  useEffect(() => {
    if (!recording) return;
    const current = recorderRef.current;
    const timer = window.setTimeout(() => {
      if (current?.state === "recording") current.stop();
    }, 115000);
    return () => window.clearTimeout(timer);
  }, [recording]);

  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    },
    [],
  );

  async function toggleRecording() {
    if (!recording && !voiceReady) {
      setVoiceResult({ transcript: "", items: [], unmatched_text: "" });
      setVoiceEditable("");
      setVoiceHelp(
        "Offline speech is not installed or not ready on this device. Voice requires the local multilingual model. You can still test the text-to-bill parser below.",
      );
      return;
    }
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    let stream: MediaStream | undefined;
    setVoiceBusy(true);
    try {
      setError("");
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error(
          "This desktop runtime does not support microphone recording. Restart the Electron app and check microphone permissions.",
        );
      }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      audioChunks.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunks.current.push(event.data);
      };
      recorder.onerror = () => {
        stream?.getTracks().forEach((track) => track.stop());
        setRecording(false);
        setError(
          "Microphone recording failed. Check that no other application is using the microphone.",
        );
      };
      recorder.onstop = async () => {
        stream?.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const audio = new Blob(audioChunks.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (!audio.size) {
          setError(
            "No audio was captured. Click the microphone, speak, then click again to stop.",
          );
          return;
        }
        setVoiceBusy(true);
        try {
          const result = await api.transcribe(audio);
          setVoiceResult(result);
          setVoiceEditable(result.transcript);
          setVoiceHelp(
            result.transcript
              ? "Speech converted locally. Check the recognised text and suggested quantities before adding to the bill."
              : "No voice was detected. Try speaking closer to the microphone or enter the transcript manually.",
          );
          if (!result.transcript.trim())
            setError("No speech was detected. Try speaking closer to the microphone.");
        } catch (error) {
          setError(error instanceof Error ? error.message : "Voice processing failed");
          setVoiceResult({ transcript: "", items: [], unmatched_text: "" });
          setVoiceEditable("");
          setVoiceHelp(
            "Local transcription failed. " +
              (error instanceof Error
                ? error.message
                : "Check the microphone and model installation.") +
              " You can still enter a spoken phrase manually below.",
          );
        } finally {
          setVoiceBusy(false);
        }
      };
      recorder.start();
      setVoiceBusy(false);
      setRecording(true);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      setVoiceBusy(false);
      setError(error instanceof Error ? error.message : "Microphone permission unavailable");
    }
  }
  return {
    recording,
    voiceBusy,
    voiceEditable,
    setVoiceEditable,
    voiceHelp,
    setVoiceHelp,
    voiceMatchBusy,
    setVoiceMatchBusy,
    voiceResult,
    setVoiceResult,
    toggleRecording,
  };
}
