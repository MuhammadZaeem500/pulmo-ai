import { getSpeechRecognitionConstructor, SpeechRecognitionLike, SpeechRecognitionEventLike, SpeechRecognitionErrorEventLike } from '@/lib/speech-recognition';
import { useState, useCallback, useRef, useEffect } from 'react';

export interface DictationState {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  isProcessing: boolean;
}

export interface VoiceToTextState {
  isRecording: boolean;
  transcript: string;
  error: string | null;
  isProcessing: boolean;
}

export interface TwoWayVoiceChatState {
  currentState: 'idle' | 'listening' | 'processing' | 'speaking' | 'error';
  userTranscript: string;
  assistantText: string;
  error: string | null;
  isVoiceChatActive: boolean;
  isMuted: boolean;
}

interface UseUnifiedVoiceModesProps {
  onDictationComplete?: (transcript: string) => void;
  onVoiceToTextComplete?: (transcript: string) => void;
  onTwoWayUserMessage?: (transcript: string) => Promise<void>;
  onTwoWayAssistantResponse?: (text: string) => Promise<void>;
}

export function useUnifiedVoiceModes(props: UseUnifiedVoiceModesProps = {}) {
  // Dictation State
  const [dictationState, setDictationState] = useState<DictationState>({
    isListening: false,
    transcript: '',
    interimTranscript: '',
    error: null,
    isProcessing: false,
  });

  // Voice-to-Text State
  const [voiceToTextState, setVoiceToTextState] = useState<VoiceToTextState>({
    isRecording: false,
    transcript: '',
    error: null,
    isProcessing: false,
  });

  // Two-Way Voice Chat State
  const [twoWayState, setTwoWayState] = useState<TwoWayVoiceChatState>({
    currentState: 'idle',
    userTranscript: '',
    assistantText: '',
    error: null,
    isVoiceChatActive: false,
    isMuted: false,
  });

  // Active mode tracking
  const [activeMode, setActiveMode] = useState<'none' | 'dictation' | 'voice-to-text' | 'two-way'>('none');

  // Refs for speech recognition
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = getSpeechRecognitionConstructor();
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
      }
    }
  }, []);

  // ============ DICTATION MODE ============
  const startDictation = useCallback(async () => {
    setDictationState((prev) => ({
      ...prev,
      isListening: true,
      error: null,
      transcript: '',
      interimTranscript: '',
    }));

    try {
      if (recognitionRef.current) {
        recognitionRef.current.onstart = () => {
          setDictationState((prev) => ({ ...prev, isListening: true }));
        };

        recognitionRef.current.onresult = (event: SpeechRecognitionEventLike) => {
          let interim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              final += transcript;
            } else {
              interim += transcript;
            }
          }

          setDictationState((prev) => ({
            ...prev,
            transcript: prev.transcript + final,
            interimTranscript: interim,
          }));
        };

        recognitionRef.current.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setDictationState((prev) => ({
            ...prev,
            error: event.error || 'Microphone error',
            isListening: false,
          }));
        };

        recognitionRef.current.onend = () => {
          setDictationState((prev) => ({
            ...prev,
            isListening: false,
            interimTranscript: '',
          }));
        };

        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.start();
      } else {
        throw new Error('Speech Recognition not supported');
      }
    } catch (error) {
      setDictationState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to start microphone',
        isListening: false,
      }));
    }
  }, []);

  const stopDictation = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setDictationState((prev) => ({
      ...prev,
      isListening: false,
      interimTranscript: '',
    }));
  }, []);

  const clearDictation = useCallback(() => {
    setDictationState({
      isListening: false,
      transcript: '',
      interimTranscript: '',
      error: null,
      isProcessing: false,
    });
  }, []);

  // ============ VOICE-TO-TEXT MODE ============
  const startVoiceToText = useCallback(async () => {
    setVoiceToTextState((prev) => ({
      ...prev,
      isRecording: true,
      error: null,
      transcript: '',
    }));

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setVoiceToTextState((prev) => ({
          ...prev,
          error: event.error || 'Recording error',
          isRecording: false,
        }));
      };

      mediaRecorder.start();

      // If Speech Recognition is available, use it for live transcription
      if (recognitionRef.current) {
        recognitionRef.current.onstart = () => {
          setVoiceToTextState((prev) => ({ ...prev, isRecording: true }));
        };

        recognitionRef.current.onresult = (event: SpeechRecognitionEventLike) => {
          let final = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              final += event.results[i][0].transcript;
            }
          }
          setVoiceToTextState((prev) => ({
            ...prev,
            transcript: prev.transcript + final,
          }));
        };

        recognitionRef.current.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setVoiceToTextState((prev) => ({
            ...prev,
            error: event.error || 'Microphone error',
            isRecording: false,
          }));
        };

        recognitionRef.current.onend = () => {
          setVoiceToTextState((prev) => ({
            ...prev,
            isRecording: false,
          }));
        };

        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.start();
      }
    } catch (error) {
      setVoiceToTextState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to access microphone',
        isRecording: false,
      }));
    }
  }, []);

  const stopVoiceToText = useCallback(async () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();

      await new Promise<void>((resolve) => {
        if (mediaRecorderRef.current) {
          mediaRecorderRef.current.onstop = () => {
            resolve();
          };
        } else {
          resolve();
        }
      });
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }

    setVoiceToTextState((prev) => ({
      ...prev,
      isRecording: false,
    }));
  }, []);

  const clearVoiceToText = useCallback(() => {
    setVoiceToTextState({
      isRecording: false,
      transcript: '',
      error: null,
      isProcessing: false,
    });
  }, []);

  // ============ TWO-WAY VOICE CHAT MODE ============
  const startTwoWayChat = useCallback(async () => {
    setTwoWayState((prev) => ({
      ...prev,
      isVoiceChatActive: true,
      currentState: 'listening',
      error: null,
    }));

    try {
      if (recognitionRef.current) {
        recognitionRef.current.onstart = () => {
          setTwoWayState((prev) => ({ ...prev, currentState: 'listening' }));
        };

        recognitionRef.current.onresult = (event: SpeechRecognitionEventLike) => { void (async () => {
          let final = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              final += event.results[i][0].transcript;
            }
          }

          if (final) {
            setTwoWayState((prev) => ({
              ...prev,
              userTranscript: final,
              currentState: 'processing',
            }));

            if (props.onTwoWayUserMessage) {
              await props.onTwoWayUserMessage(final);
            }
          }
        })(); };

        recognitionRef.current.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setTwoWayState((prev) => ({
            ...prev,
            error: event.error || 'Microphone error',
            currentState: 'error',
          }));
        };

        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';
        recognitionRef.current.start();
      }
    } catch (error) {
      setTwoWayState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to start voice chat',
        currentState: 'error',
      }));
    }
  }, [props]);

  const stopTwoWayChat = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setTwoWayState((prev) => ({
      ...prev,
      isVoiceChatActive: false,
      currentState: 'idle',
      userTranscript: '',
      assistantText: '',
    }));
  }, []);

  const toggleMuteTwoWayChat = useCallback(() => {
    setTwoWayState((prev) => ({
      ...prev,
      isMuted: !prev.isMuted,
    }));
  }, []);

  const interruptTwoWayChat = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setTwoWayState((prev) => ({
      ...prev,
      currentState: 'listening',
      assistantText: '',
    }));
  }, []);

  return {
    // State
    dictationState,
    voiceToTextState,
    twoWayState,
    activeMode,

    // Mode management
    setActiveMode,

    // Dictation controls
    startDictation,
    stopDictation,
    clearDictation,

    // Voice-to-Text controls
    startVoiceToText,
    stopVoiceToText,
    clearVoiceToText,

    // Two-Way Voice Chat controls
    startTwoWayChat,
    stopTwoWayChat,
    toggleMuteTwoWayChat,
    interruptTwoWayChat,
  };
}
