'use client';

import React from 'react';
import { Mic, Square, Volume2, VolumeX, Phone, AlertCircle } from 'lucide-react';
import { useLocale } from '@/components/providers/LocaleProvider';
import type { VoiceMode } from '@/hooks/useChatbotVoiceMode';

interface ChatbotVoiceModeButtonProps {
  isVoiceModeActive: boolean;
  currentState: VoiceMode;
  liveTranscript: string;
  isMuted: boolean;
  isAssistantSpeaking: boolean;
  error: string | null;
  onActivate: () => Promise<void>;
  onDeactivate: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
}

export function ChatbotVoiceModeButton({
  isVoiceModeActive,
  currentState,
  liveTranscript,
  isMuted,
  isAssistantSpeaking,
  error,
  onActivate,
  onDeactivate,
  onToggleMute,
  onInterrupt,
}: ChatbotVoiceModeButtonProps) {
  const { t } = useLocale();

  if (!isVoiceModeActive) {
    return (
      <button
        onClick={() => void onActivate()}
        title={t('voiceMode', 'Voice Mode')}
        className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-blue-600"
      >
        <Mic className="h-4 w-4" />
      </button>
    );
  }

  const getStateColor = () => {
    switch (currentState) {
      case 'listening':
        return 'bg-red-100 text-red-700 border-red-300';
      case 'thinking':
        return 'bg-blue-100 text-blue-700 border-blue-300';
      case 'speaking':
        return 'bg-green-100 text-green-700 border-green-300';
      case 'error':
        return 'bg-orange-100 text-orange-700 border-orange-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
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
      case 'error':
        return t('voiceError', 'Error');
      default:
        return 'Voice';
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-1">
      {/* Voice mode status indicator */}
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium ${getStateColor()}`}
      >
        {currentState === 'listening' && (
          <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
        )}
        {currentState === 'thinking' && (
          <div className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
        )}
        {currentState === 'speaking' && (
          <div className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
        )}
        {currentState === 'error' && <AlertCircle className="h-4 w-4" />}
        <span>{getStateLabel()}</span>
      </div>

      {/* Live transcript preview */}
      {liveTranscript && (
        <div className="hidden max-w-xs truncate rounded-lg bg-slate-50 px-2 py-1 text-xs text-slate-600 md:block dark:bg-slate-800 dark:text-slate-300">
          {liveTranscript}
        </div>
      )}

      {/* Mute/Unmute button */}
      <button
        onClick={onToggleMute}
        title={isMuted ? t('voiceUnmute', 'Unmute') : t('voiceMute', 'Mute')}
        className={`flex shrink-0 cursor-pointer items-center rounded-lg px-2 py-2 text-xs transition-colors ${
          isMuted
            ? 'bg-orange-100 text-orange-700 hover:bg-orange-200'
            : 'text-gray-500 hover:bg-gray-100'
        }`}
      >
        {isMuted ? (
          <VolumeX className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </button>

      {/* Interrupt button (when assistant speaking) */}
      {isAssistantSpeaking && (
        <button
          onClick={onInterrupt}
          title={t('voiceInterrupt', 'Interrupt')}
          className="flex shrink-0 cursor-pointer items-center rounded-lg bg-orange-100 px-2 py-2 text-xs text-orange-700 transition-colors hover:bg-orange-200"
        >
          <Square className="h-4 w-4" />
        </button>
      )}

      {/* Exit voice mode button */}
      <button
        onClick={onDeactivate}
        title={t('voiceExit', 'Exit voice mode')}
        className="flex shrink-0 cursor-pointer items-center rounded-lg px-2 py-2 text-xs text-gray-500 transition-colors hover:bg-red-100 hover:text-red-600"
      >
        <Phone className="h-4 w-4" />
      </button>

      {/* Error message */}
      {error && (
        <div className="rounded-lg bg-red-100 px-2 py-1 text-xs text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
