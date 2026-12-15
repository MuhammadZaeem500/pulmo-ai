import type { MutableRefObject } from 'react';
import { transcribeVoice } from '@/services/voice.service';

export interface TranscriptionRecorderOptions {
  recorderRef: MutableRefObject<MediaRecorder | null>;
  chunksRef: MutableRefObject<Blob[]>;
  /** Called when recording stops and upload to the backend begins. */
  onProcessing: () => void;
  /** Called with the backend transcript. Runs inside the same guard as the upload. */
  onTranscript: (transcript: string) => void;
  /** Called when the upload or the transcript callback fails. */
  onFailure: () => void;
}

/**
 * Fallback for browsers without the Web Speech API: records microphone audio with
 * MediaRecorder, then sends the clip to the backend for transcription.
 * Rejects if microphone access is denied, so callers can surface that error.
 */
export async function startTranscriptionRecorder({
  recorderRef,
  chunksRef,
  onProcessing,
  onTranscript,
  onFailure,
}: TranscriptionRecorderOptions): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  const recorder = new MediaRecorder(stream);
  recorderRef.current = recorder;
  chunksRef.current = [];

  recorder.ondataavailable = (event) => {
    chunksRef.current.push(event.data);
  };

  recorder.onstop = async () => {
    const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
    chunksRef.current = [];

    onProcessing();

    try {
      const transcript = await transcribeVoice(audioBlob);
      onTranscript(transcript);
    } catch {
      onFailure();
    }

    stream.getTracks().forEach((track) => track.stop());
  };

  recorder.start();
}
