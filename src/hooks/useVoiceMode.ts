'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { synthesizeSpeech } from '@/services/voice.service';
import { VoiceMode } from '@/components/chatbot/VoiceModeOverlay';

interface UseVoiceModeOptions {
  onUserMessage: (transcript: string) => Promise<void>;
  onAssistantResponse: (text: string) => Promise<string | null>;
}

export function useVoiceMode({ onUserMessage, onAssistantResponse }: UseVoiceModeOptions) {
  const [isActive, setIsActive] = useState(false);
  const [currentState, setCurrentState] = useState<VoiceMode>('paused');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef<VoiceMode>('paused');
  const autoTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    stateRef.current = currentState;
  }, [currentState]);

  const activateVoiceMode = useCallback(() => {
    setIsActive(true);
    setCurrentState('listening');
    setLiveTranscript('');
  }, []);

  const deactivateVoiceMode = useCallback(() => {
    setIsActive(false);
    setCurrentState('paused');
    setLiveTranscript('');
    setIsAssistantSpeaking(false);

    // Stop any playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    // Clear any pending timeouts
    if (autoTurnTimeoutRef.current) {
      clearTimeout(autoTurnTimeoutRef.current);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (currentState === 'listening') {
      setCurrentState('thinking');
    }
  }, [currentState]);

  const interruptAssistant = useCallback(() => {
    if (isAssistantSpeaking) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsAssistantSpeaking(false);
      setCurrentState('listening');
    }
  }, [isAssistantSpeaking]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleUserMessage = useCallback(
    async (transcript: string) => {
      try {
        setLiveTranscript(transcript);
        setCurrentState('thinking');

        // Send user message through the chatbot pipeline
        await onUserMessage(transcript);

        // Automatically resume listening if still in voice mode
        if (isActive && stateRef.current === 'thinking') {
          setCurrentState('listening');
        }
      } catch (error) {
        console.error('Error handling user message:', error);
        setCurrentState('listening');
      }
    },
    [onUserMessage, isActive]
  );

  const handleAssistantResponse = useCallback(
    async (assistantText: string) => {
      try {
        if (!isActive || isMuted) {
          return null;
        }

        setCurrentState('speaking');
        setIsAssistantSpeaking(true);

        // Get audio blob from TTS
        const audioBlob = await synthesizeSpeech(assistantText);

        // Create audio element and play
        return new Promise<string | null>((resolve) => {
          if (!audioRef.current) {
            audioRef.current = new Audio();
          }

          const audio = audioRef.current;

          // Convert blob to object URL
          const audioUrl = URL.createObjectURL(audioBlob);
          audio.src = audioUrl;

          audio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            setIsAssistantSpeaking(false);

            // Auto-resume listening if still in voice mode
            if (isActive && stateRef.current === 'speaking') {
              setCurrentState('listening');
            }

            resolve(null);
          };

          audio.onerror = (error) => {
            console.error('Audio playback error:', error);
            URL.revokeObjectURL(audioUrl);
            setIsAssistantSpeaking(false);
            setCurrentState('listening');
            resolve(null);
          };

          // Handle browser autoplay restrictions
          audio.play().catch((error) => {
            console.error('Autoplay blocked:', error);
            setIsAssistantSpeaking(false);
            setCurrentState('listening');
            resolve(null);
          });
        });
      } catch (error) {
        console.error('Error synthesizing speech:', error);
        setIsAssistantSpeaking(false);
        setCurrentState('listening');
        return null;
      }
    },
    [isActive, isMuted]
  );

  return {
    isActive,
    currentState,
    liveTranscript,
    isMuted,
    isAssistantSpeaking,
    activateVoiceMode,
    deactivateVoiceMode,
    stopListening,
    interruptAssistant,
    toggleMute,
    handleUserMessage,
    handleAssistantResponse,
  };
}
