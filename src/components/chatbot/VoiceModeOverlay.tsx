'use client';

import { getSpeechRecognitionConstructor, SpeechRecognitionLike, SpeechRecognitionEventLike, SpeechRecognitionErrorEventLike } from '@/lib/speech-recognition';
import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Volume2, VolumeX, Loader2, Phone, X } from 'lucide-react';
import { useLocale } from '@/components/providers/LocaleProvider';
import { useToast } from '@/hooks/useToast';

export type VoiceMode = 'listening' | 'thinking' | 'speaking' | 'paused';

interface VoiceModeOverlayProps {
  isActive: boolean;
  onClose: () => void;
  onUserMessage: (transcript: string) => Promise<void>;
  isAssistantSpeaking: boolean;
  onInterrupt: () => void;
  currentState: VoiceMode;
  liveTranscript: string;
  isMuted: boolean;
  onToggleMute: () => void;
}

export function VoiceModeOverlay({
  isActive,
  onClose,
  onUserMessage,
  isAssistantSpeaking,
  onInterrupt,
  currentState,
  liveTranscript,
  isMuted,
  onToggleMute,
}: VoiceModeOverlayProps) {
  const { t } = useLocale();
  const { error } = useToast();
  const [isBrowserListening, setIsBrowserListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [interimTranscript, setInterimTranscript] = useState('');

  // Initialize speech recognition (if available)
  useEffect(() => {
    if (!isActive) return;

    const SpeechRecognition =
      getSpeechRecognitionConstructor();

    if (!SpeechRecognition) {
      error(
        t('voiceNoSpeechRecognition', 'Speech recognition not available in this browser.')
      );
      onClose();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsBrowserListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript + ' ';
        } else {
          interim += transcript;
        }
      }

      setInterimTranscript(interim);
      
      // If we have a final transcript, submit it
      if (final.trim()) {
        recognition.stop();
        onUserMessage(final.trim()).catch((err) => {
          console.error('Error sending user message:', err);
          error(t('voiceMessageError', 'Failed to send message.'));
        });
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      console.error('Speech recognition error:', event.error);
      error(
        t('voiceSpeechError', `Speech error: ${event.error}`)
      );
    };

    recognition.onend = () => {
      setIsBrowserListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.abort();
    };
  }, [isActive, onClose, onUserMessage, error, t]);

  // Start listening when in listening state
  useEffect(() => {
    if (!isActive || currentState !== 'listening') return;

    if (recognitionRef.current && !isBrowserListening) {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error('Error starting recognition:', err);
      }
    }
  }, [isActive, currentState, isBrowserListening]);

  // Handle interrupt when user starts speaking while assistant is speaking
  useEffect(() => {
    if (isAssistantSpeaking && currentState === 'listening') {
      onInterrupt();
    }
  }, [isAssistantSpeaking, currentState, onInterrupt]);

  if (!isActive) return null;

  const getStateColor = () => {
    switch (currentState) {
      case 'listening':
        return 'from-red-500 to-red-600';
      case 'thinking':
        return 'from-blue-500 to-blue-600';
      case 'speaking':
        return 'from-green-500 to-green-600';
      case 'paused':
        return 'from-slate-400 to-slate-500';
      default:
        return 'from-slate-400 to-slate-500';
    }
  };

  const getStateLabel = () => {
    switch (currentState) {
      case 'listening':
        return t('voiceListening', 'Listening...');
      case 'thinking':
        return t('voiceThinking', 'Thinking...');
      case 'speaking':
        return t('voiceSpeaking', 'Speaking...');
      case 'paused':
        return t('voicePaused', 'Paused');
      default:
        return '';
    }
  };

  return (
    <div className="fixed bottom-24 right-6 w-96 max-w-[calc(100vw-24px)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-40">
      {/* Header */}
      <div className={`bg-gradient-to-r ${getStateColor()} text-white px-4 py-3 flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <Mic className="h-5 w-5" />
          <span className="font-semibold text-sm">{getStateLabel()}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-white/20 rounded-lg transition"
          title={t('voiceExitMode', 'Exit voice mode')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Transcript Display */}
      <div className="px-4 py-4 bg-slate-50 dark:bg-slate-800 min-h-20 max-h-32 overflow-y-auto">
        {liveTranscript ? (
          <p className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed">
            {liveTranscript}
          </p>
        ) : interimTranscript ? (
          <p className="text-slate-500 dark:text-slate-400 text-sm italic">
            {interimTranscript}
          </p>
        ) : (
          <p className="text-slate-400 dark:text-slate-500 text-sm">
            {t('voiceWaitingForInput', 'Waiting for your voice...')}
          </p>
        )}
      </div>

      {/* Controls */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 flex gap-2">
        <button
          onClick={onToggleMute}
          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-medium text-sm transition ${
            isMuted
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
          }`}
        >
          {isMuted ? (
            <>
              <VolumeX className="h-4 w-4" />
              <span>{t('voiceMuted', 'Muted')}</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" />
              <span>{t('voiceUnmuted', 'Unmuted')}</span>
            </>
          )}
        </button>

        {currentState === 'listening' && (
          <button
            onClick={() => {
              if (recognitionRef.current) {
                recognitionRef.current.stop();
              }
            }}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-medium text-sm bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition"
          >
            <Square className="h-4 w-4" />
            <span>{t('voiceStop', 'Stop')}</span>
          </button>
        )}

        {isAssistantSpeaking && (
          <button
            onClick={onInterrupt}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-medium text-sm bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 hover:bg-orange-200 dark:hover:bg-orange-900/50 transition"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('voiceInterrupt', 'Interrupt')}</span>
          </button>
        )}

        <button
          onClick={onClose}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-medium text-sm bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition"
        >
          <Phone className="h-4 w-4" />
          <span>{t('voiceExit', 'Exit')}</span>
        </button>
      </div>
    </div>
  );
}
