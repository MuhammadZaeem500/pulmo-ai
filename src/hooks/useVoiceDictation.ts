'use client';

import { getSpeechRecognitionConstructor, SpeechRecognitionLike, SpeechRecognitionEventLike, SpeechRecognitionErrorEventLike } from '@/lib/speech-recognition';
import { useState, useCallback, useRef } from 'react';
import { transcribeVoice } from '@/services/voice.service';

interface UseVoiceDictationProps {
  onTranscriptUpdate?: (transcript: string) => void;
  enabled?: boolean;
}

interface VoiceDictationState {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  isProcessing: boolean;
}

export function useVoiceDictation({
  onTranscriptUpdate,
  enabled = true,
}: UseVoiceDictationProps) {
  const [state, setState] = useState<VoiceDictationState>({
    isListening: false,
    transcript: '',
    interimTranscript: '',
    error: null,
    isProcessing: false,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const startListening = useCallback(async () => {
    if (!enabled) return;

    setState((prev) => ({
      ...prev,
      isListening: true,
      error: null,
      transcript: '',
      interimTranscript: '',
    }));

    try {
      // Use Web Speech API for real-time interim transcription
      const SpeechRecognition =
        getSpeechRecognitionConstructor();

      if (!SpeechRecognition) {
        // Fallback to MediaRecorder + backend transcription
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
              transcript: transcript,
              interimTranscript: '',
              isProcessing: false,
              isListening: false,
            }));

            onTranscriptUpdate?.(transcript);
          } catch {
            setState((prev) => ({
              ...prev,
              error: 'Transcription failed. Please try again.',
              isProcessing: false,
              isListening: false,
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
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      let finalTranscript = '';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;

          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }

        setState((prev) => ({
          ...prev,
          transcript: finalTranscript,
          interimTranscript,
        }));

        onTranscriptUpdate?.(finalTranscript + interimTranscript);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setState((prev) => ({
          ...prev,
          error: `Speech recognition error: ${event.error}`,
          isListening: false,
        }));
      };

      recognition.onend = () => {
        setState((prev) => ({
          ...prev,
          isListening: false,
          interimTranscript: '',
        }));
      };

      recognition.start();
    } catch {
      setState((prev) => ({
        ...prev,
        error: 'Microphone access denied. Please check permissions.',
        isListening: false,
      }));
    }
  }, [enabled, onTranscriptUpdate]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (mediaRecorderRef.current && state.isListening) {
      mediaRecorderRef.current.stop();
    }

    setState((prev) => ({
      ...prev,
      isListening: false,
      interimTranscript: '',
    }));
  }, [state.isListening]);

  const clearTranscript = useCallback(() => {
    setState((prev) => ({
      ...prev,
      transcript: '',
      interimTranscript: '',
      error: null,
    }));
  }, []);

  return {
    ...state,
    startListening,
    stopListening,
    clearTranscript,
  };
}
