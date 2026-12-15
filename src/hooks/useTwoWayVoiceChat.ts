'use client';

import { getSpeechRecognitionConstructor, SpeechRecognitionLike, SpeechRecognitionEventLike, SpeechRecognitionErrorEventLike } from '@/lib/speech-recognition';
import { useState, useCallback, useRef } from 'react';
import { transcribeVoice, synthesizeSpeech } from '@/services/voice.service';

interface UseTwoWayVoiceChatProps {
  onUserMessage?: (transcript: string) => void;
  onAssistantResponse?: (message: string) => void;
  enabled?: boolean;
}

type VoiceChatState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

interface TwoWayVoiceChatState {
  currentState: VoiceChatState;
  userTranscript: string;
  assistantText: string;
  error: string | null;
  isVoiceChatActive: boolean;
  isMuted: boolean;
}

export function useTwoWayVoiceChat({
  onUserMessage,
  enabled = true,
}: UseTwoWayVoiceChatProps) {
  const [state, setState] = useState<TwoWayVoiceChatState>({
    currentState: 'idle',
    userTranscript: '',
    assistantText: '',
    error: null,
    isVoiceChatActive: false,
    isMuted: false,
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isVoiceChatActiveRef = useRef(false);

  const resumeListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.start();
    }
  }, []);

  const speakText = useCallback(
    async (text: string, langCode: string = 'en') => {
      if (state.isMuted) return;

      setState((prev) => ({ ...prev, currentState: 'speaking' }));

      try {
        const audioBlob = await synthesizeSpeech(text, langCode);

        if (!audioRef.current) {
          audioRef.current = new Audio();
        }

        const audioUrl = URL.createObjectURL(audioBlob);
        audioRef.current.src = audioUrl;

        await new Promise<void>((resolve, reject) => {
          if (!audioRef.current) return reject(new Error('Audio element not found'));

          audioRef.current.onended = () => resolve();
          audioRef.current.onerror = () =>
            reject(new Error('Audio playback failed'));

          audioRef.current.play().catch(reject);
        });

        URL.revokeObjectURL(audioUrl);

        if (isVoiceChatActiveRef.current) {
          setState((prev) => ({ ...prev, currentState: 'listening' }));
          resumeListening();
        } else {
          setState((prev) => ({ ...prev, currentState: 'idle' }));
        }
      } catch (err) {
        console.error('TTS error:', err);

        // Fallback to browser speech synthesis
        try {
          if (typeof window === 'undefined' || !window.speechSynthesis)
            throw new Error('Browser speech synthesis unavailable');

          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = langCode;

          await new Promise<void>((resolve, reject) => {
            utterance.onend = () => resolve();
            utterance.onerror = () =>
              reject(new Error('Browser speech synthesis failed'));

            window.speechSynthesis.speak(utterance);
          });

          if (isVoiceChatActiveRef.current) {
            setState((prev) => ({ ...prev, currentState: 'listening' }));
            resumeListening();
          } else {
            setState((prev) => ({ ...prev, currentState: 'idle' }));
          }
        } catch (fallbackErr) {
          console.error('Fallback TTS error:', fallbackErr);
          setState((prev) => ({
            ...prev,
            currentState: 'error',
            error: 'Could not play audio response',
          }));
        }
      }
    },
    [state.isMuted, resumeListening],
  );

  const startVoiceChat = useCallback(async () => {
    if (!enabled) return;

    isVoiceChatActiveRef.current = true;

    setState((prev) => ({
      ...prev,
      isVoiceChatActive: true,
      currentState: 'listening',
      error: null,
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

          if (!isVoiceChatActiveRef.current) return;

          setState((prev) => ({ ...prev, currentState: 'processing' }));

          try {
            const transcript = await transcribeVoice(audioBlob);

            setState((prev) => ({
              ...prev,
              userTranscript: transcript,
            }));

            onUserMessage?.(transcript);
          } catch {
            setState((prev) => ({
              ...prev,
              error: 'Transcription failed',
              currentState: 'error',
            }));
          }

          if (isVoiceChatActiveRef.current) {
            setTimeout(() => {
              recorder.start();
            }, 500);
          }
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

        if (transcript && isVoiceChatActiveRef.current) {
          setState((prev) => ({
            ...prev,
            userTranscript: transcript,
            currentState: 'processing',
          }));

          onUserMessage?.(transcript);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!isVoiceChatActiveRef.current) return;

        setState((prev) => ({
          ...prev,
          error: `Error: ${event.error}`,
          currentState: 'error',
        }));

        setTimeout(() => {
          if (isVoiceChatActiveRef.current) {
            setState((prev) => ({ ...prev, currentState: 'listening' }));
            resumeListening();
          }
        }, 2000);
      };

      recognition.onend = () => {
        if (isVoiceChatActiveRef.current) {
          setTimeout(() => {
            if (isVoiceChatActiveRef.current) {
              resumeListening();
            }
          }, 500);
        }
      };

      recognition.start();
    } catch {
      isVoiceChatActiveRef.current = false;

      setState((prev) => ({
        ...prev,
        error: 'Microphone access denied',
        currentState: 'error',
        isVoiceChatActive: false,
      }));
    }
  }, [enabled, onUserMessage, resumeListening]);

  const stopVoiceChat = useCallback(() => {
    isVoiceChatActiveRef.current = false;

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    setState((prev) => ({
      ...prev,
      isVoiceChatActive: false,
      currentState: 'idle',
    }));
  }, []);

  const toggleMute = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isMuted: !prev.isMuted,
    }));
  }, []);

  const interruptAssistant = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    setState((prev) => ({ ...prev, currentState: 'listening' }));
    resumeListening();
  }, [resumeListening]);

  return {
    ...state,
    startVoiceChat,
    stopVoiceChat,
    toggleMute,
    interruptAssistant,
    speakText,
    setAssistantText: (text: string) =>
      setState((prev) => ({ ...prev, assistantText: text })),
    setUserTranscript: (text: string) =>
      setState((prev) => ({ ...prev, userTranscript: text })),
  };
}
