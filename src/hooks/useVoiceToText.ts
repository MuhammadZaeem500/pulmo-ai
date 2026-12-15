'use client';

import { getSpeechRecognitionConstructor, SpeechRecognitionLike, SpeechRecognitionEventLike, SpeechRecognitionErrorEventLike } from '@/lib/speech-recognition';
import { useState, useCallback, useRef } from 'react';
import { transcribeVoice } from '@/services/voice.service';

interface UseVoiceToTextProps {
  onMessageReady?: (transcript: string) => void;
  enabled?: boolean;
}

interface VoiceToTextState {
  isRecording: boolean;
  transcript: string;
  error: string | null;
  isProcessing: boolean;
}

export function useVoiceToText({
  onMessageReady,
  enabled = true,
}: UseVoiceToTextProps) {
  const [state, setState] = useState<VoiceToTextState>({
    isRecording: false,
    transcript: '',
    error: null,
    isProcessing: false,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const startRecording = useCallback(async () => {
    if (!enabled) return;

    setState((prev) => ({
      ...prev,
      isRecording: true,
      error: null,
      transcript: '',
    }));

    try {
      const SpeechRecognition =
        getSpeechRecognitionConstructor();

      if (!SpeechRecognition) {
        // Fallback to MediaRecorder
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          audioChunksRef.current.push(event.data);
        };

        recorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, {
            type: 'audio/webm',
          });
          audioChunksRef.current = [];

          setState((prev) => ({ ...prev, isProcessing: true }));

          try {
            const transcript = await transcribeVoice(audioBlob);

            setState((prev) => ({
              ...prev,
              transcript,
              isProcessing: false,
              isRecording: false,
            }));

            onMessageReady?.(transcript);
          } catch {
            setState((prev) => ({
              ...prev,
              error: 'Failed to transcribe. Please try again.',
              isProcessing: false,
              isRecording: false,
            }));
          }

          stream.getTracks().forEach((track) => track.stop());
        };

        recorder.start();
        return;
      }

      // Web Speech API path
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let transcript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript;
          }
        }

        if (transcript) {
          setState((prev) => ({
            ...prev,
            transcript,
            isRecording: false,
          }));

          onMessageReady?.(transcript);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setState((prev) => ({
          ...prev,
          error: `Error: ${event.error}`,
          isRecording: false,
        }));
      };

      recognition.onend = () => {
        setState((prev) => ({
          ...prev,
          isRecording: false,
        }));
      };

      recognition.start();
    } catch {
      setState((prev) => ({
        ...prev,
        error: 'Microphone access denied.',
        isRecording: false,
      }));
    }
  }, [enabled, onMessageReady]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (mediaRecorderRef.current && state.isRecording) {
      mediaRecorderRef.current.stop();
    }

    setState((prev) => ({
      ...prev,
      isRecording: false,
    }));
  }, [state.isRecording]);

  const clearTranscript = useCallback(() => {
    setState((prev) => ({
      ...prev,
      transcript: '',
      error: null,
    }));
  }, []);

  return {
    ...state,
    startRecording,
    stopRecording,
    clearTranscript,
  };
}
