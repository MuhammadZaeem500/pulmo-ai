'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { synthesizeSpeech } from '@/services/voice.service';

export type VoiceMode = 'idle' | 'listening' | 'thinking' | 'speaking' | 'paused' | 'error';

interface UseChatbotVoiceModeOptions {
  onUserTranscript: (transcript: string) => Promise<void>;
  onAssistantResponseText?: (text: string) => Promise<void>;
  enabled?: boolean;
}

interface ChatbotVoiceModeState {
  isVoiceModeActive: boolean;
  currentState: VoiceMode;
  liveTranscript: string;
  isMuted: boolean;
  isAssistantSpeaking: boolean;
  error: string | null;
  activateVoiceMode: () => Promise<void>;
  deactivateVoiceMode: () => void;
  toggleMute: () => void;
  interruptAssistant: () => void;
}

/**
 * Comprehensive voice mode hook for chatbot with two-way conversation,
 * auto-turn loop, live transcription, interrupt handling, and error recovery.
 */
export function useChatbotVoiceMode({
  onUserTranscript,
  onAssistantResponseText,
  enabled = true,
}: UseChatbotVoiceModeOptions): ChatbotVoiceModeState {
  const [isVoiceModeActive, setIsVoiceModeActive] = useState(false);
  const [currentState, setCurrentState] = useState<VoiceMode>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // References for managing recognition and audio
  const recognitionRef = useRef<any | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef<VoiceMode>('idle');
  const isVoiceModeActiveRef = useRef(false);
  const autoTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const finalTranscriptRef = useRef('');

  // Keep refs in sync with state for async callbacks
  useEffect(() => {
    stateRef.current = currentState;
  }, [currentState]);

  useEffect(() => {
    isVoiceModeActiveRef.current = isVoiceModeActive;
  }, [isVoiceModeActive]);

  // Initialize speech recognition on mount
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('Speech recognition not available in this browser');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setError(null);
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      let isFinal = false;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscriptRef.current += transcript + ' ';
          isFinal = true;
        } else {
          interim += transcript;
        }
      }

      // Show live interim transcription
      if (!isFinal && interim) {
        setLiveTranscript(interim);
      }

      // When speech ends (final result received), prepare to send
      if (isFinal && finalTranscriptRef.current.trim()) {
        recognition.stop();
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setError(`Speech error: ${event.error}`);
      setCurrentState('error');

      // Auto-recover after short delay
      autoTurnTimeoutRef.current = setTimeout(() => {
        if (isVoiceModeActiveRef.current && stateRef.current === 'error') {
          setCurrentState('listening');
          setError(null);
        }
      }, 2000);
    };

    recognition.onend = async () => {
      // If we have a final transcript, submit it
      if (finalTranscriptRef.current.trim()) {
        const transcript = finalTranscriptRef.current.trim();
        finalTranscriptRef.current = '';
        setLiveTranscript(transcript);

        try {
          setCurrentState('thinking');
          await onUserTranscript(transcript);

          // Auto-resume listening if voice mode still active
          if (isVoiceModeActiveRef.current && stateRef.current === 'thinking') {
            setCurrentState('listening');
            setTimeout(() => {
              if (recognitionRef.current && isVoiceModeActiveRef.current) {
                try {
                  recognitionRef.current.start();
                } catch (e) {
                  console.error('Error restarting recognition:', e);
                }
              }
            }, 300);
          }
        } catch (err) {
          console.error('Error processing transcript:', err);
          setError('Failed to process your message');
          setCurrentState('error');

          // Auto-recover
          autoTurnTimeoutRef.current = setTimeout(() => {
            if (isVoiceModeActiveRef.current) {
              setCurrentState('listening');
              setError(null);
            }
          }, 2000);
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.abort();
      if (autoTurnTimeoutRef.current) {
        clearTimeout(autoTurnTimeoutRef.current);
      }
    };
  }, [enabled, onUserTranscript]);

  const activateVoiceMode = useCallback(async () => {
    if (!enabled || !recognitionRef.current) {
      setError('Voice mode not available');
      return;
    }

    try {
      // Check microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      setIsVoiceModeActive(true);
      setCurrentState('listening');
      setLiveTranscript('');
      setError(null);
      finalTranscriptRef.current = '';

      // Start listening
      recognitionRef.current.start();
    } catch (err) {
      console.error('Microphone permission error:', err);
      setError('Microphone permission denied');
      setCurrentState('error');
    }
  }, [enabled]);

  const deactivateVoiceMode = useCallback(() => {
    setIsVoiceModeActive(false);
    setCurrentState('idle');
    setLiveTranscript('');
    setError(null);

    // Stop recognition
    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }

    // Stop any playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    // Clear timeouts
    if (autoTurnTimeoutRef.current) {
      clearTimeout(autoTurnTimeoutRef.current);
    }

    setIsAssistantSpeaking(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);

    // If currently playing and now muting, stop playback
    if (!isMuted && isAssistantSpeaking && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsAssistantSpeaking(false);
      setCurrentState('listening');
    }
  }, [isMuted, isAssistantSpeaking]);

  const interruptAssistant = useCallback(() => {
    if (isAssistantSpeaking && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsAssistantSpeaking(false);

      // Switch back to listening if voice mode active
      if (isVoiceModeActiveRef.current) {
        setCurrentState('listening');

        // Resume recognition
        if (recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch (e) {
            console.error('Error resuming recognition:', e);
          }
        }
      }
    }
  }, [isAssistantSpeaking]);

  // Auto-play assistant response when available
  const playAssistantResponse = useCallback(
    async (assistantText: string) => {
      if (!isVoiceModeActiveRef.current || isMuted || !assistantText.trim()) {
        return;
      }

      try {
        setCurrentState('speaking');
        setIsAssistantSpeaking(true);

        // Get audio blob from TTS
        const audioBlob = await synthesizeSpeech(assistantText);

        if (!audioRef.current) {
          audioRef.current = new Audio();
        }

        const audio = audioRef.current;
        const audioUrl = URL.createObjectURL(audioBlob);
        audio.src = audioUrl;

        return new Promise<void>((resolve) => {
          audio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            setIsAssistantSpeaking(false);

            // Auto-resume listening if voice mode still active
            if (isVoiceModeActiveRef.current && stateRef.current === 'speaking') {
              setCurrentState('listening');

              // Resume recognition
              if (recognitionRef.current) {
                try {
                  recognitionRef.current.start();
                } catch (e) {
                  console.error('Error resuming recognition after TTS:', e);
                }
              }
            }

            resolve();
          };

          audio.onerror = (err) => {
            console.error('Audio playback error:', err);
            URL.revokeObjectURL(audioUrl);
            setIsAssistantSpeaking(false);
            setCurrentState('listening');
            resolve();
          };

          // Try to play, handling autoplay restrictions
          audio.play().catch((err) => {
            console.error('Autoplay blocked:', err);
            setIsAssistantSpeaking(false);
            setCurrentState('listening');
            resolve();
          });
        });
      } catch (err) {
        console.error('TTS synthesis error:', err);
        setIsAssistantSpeaking(false);
        setError('Could not play audio response');
        setCurrentState('error');
      }
    },
    [isMuted]
  );

  return {
    isVoiceModeActive,
    currentState,
    liveTranscript,
    isMuted,
    isAssistantSpeaking,
    error,
    activateVoiceMode,
    deactivateVoiceMode,
    toggleMute,
    interruptAssistant,
  };
}
