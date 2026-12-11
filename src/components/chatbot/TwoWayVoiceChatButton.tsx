'use client';

import React from 'react';
import { Mic, Square, Volume2, VolumeX, Phone, PhoneOff } from 'lucide-react';

type VoiceChatState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

interface TwoWayVoiceChatButtonProps {
  isVoiceChatActive: boolean;
  currentState: VoiceChatState;
  userTranscript: string;
  assistantText: string;
  error: string | null;
  isMuted: boolean;
  onStart: () => void;
  onStop: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  t: (key: string, fallback: string) => string;
}

const stateColors: Record<VoiceChatState, string> = {
  idle: 'bg-green-50 text-green-600',
  listening: 'bg-red-50 text-red-600 animate-pulse',
  processing: 'bg-blue-50 text-blue-600',
  speaking: 'bg-green-50 text-green-600 animate-pulse',
  error: 'bg-red-50 text-red-600',
};

const stateLabels: Record<VoiceChatState, string> = {
  idle: 'Ready',
  listening: 'Listening...',
  processing: 'Processing...',
  speaking: 'Speaking...',
  error: 'Error',
};

export function TwoWayVoiceChatButton({
  isVoiceChatActive,
  currentState,
  userTranscript,
  assistantText,
  error,
  isMuted,
  onStart,
  onStop,
  onToggleMute,
  onInterrupt,
  t,
}: TwoWayVoiceChatButtonProps) {
  const stateColor = stateColors[currentState];
  const stateLabel = stateLabels[currentState];

  return (
    <div className="flex flex-col gap-3">
      {/* Main Control Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Start/Stop Button */}
        <button
          type="button"
          onClick={isVoiceChatActive ? onStop : onStart}
          title={
            isVoiceChatActive
              ? t('voiceEndChat', 'End voice chat')
              : t('voiceStartChat', 'Start voice chat')
          }
          aria-label={
            isVoiceChatActive
              ? t('voiceEndChat', 'End voice chat')
              : t('voiceStartChat', 'Start voice chat')
          }
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            isVoiceChatActive
              ? 'bg-red-500 text-white hover:bg-red-600'
              : 'bg-green-500 text-white hover:bg-green-600'
          }`}
        >
          {isVoiceChatActive ? (
            <>
              <PhoneOff className="h-4 w-4" />
              <span>{t('voiceEnd', 'End')}</span>
            </>
          ) : (
            <>
              <Phone className="h-4 w-4" />
              <span>{t('voiceChat', 'Voice Chat')}</span>
            </>
          )}
        </button>

        {/* Mute Button (only show when active) */}
        {isVoiceChatActive && (
          <button
            type="button"
            onClick={onToggleMute}
            title={
              isMuted
                ? t('voiceUnmute', 'Unmute audio')
                : t('voiceMute', 'Mute audio')
            }
            aria-label={
              isMuted
                ? t('voiceUnmute', 'Unmute audio')
                : t('voiceMute', 'Mute audio')
            }
            className={`rounded-lg p-2 transition-colors ${
              isMuted
                ? 'bg-yellow-100 text-yellow-600 hover:bg-yellow-200'
                : 'bg-blue-100 text-blue-600 hover:bg-blue-200'
            }`}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Interrupt Button (only show when speaking) */}
        {isVoiceChatActive && currentState === 'speaking' && (
          <button
            type="button"
            onClick={onInterrupt}
            title={t('voiceInterrupt', 'Interrupt assistant')}
            aria-label={t('voiceInterrupt', 'Interrupt assistant')}
            className="rounded-lg bg-purple-100 p-2 text-purple-600 transition-colors hover:bg-purple-200"
          >
            <Square className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Status Indicator */}
      {isVoiceChatActive && (
        <div className={`rounded-lg ${stateColor} px-3 py-2`}>
          <p className="text-xs font-medium">
            {currentState === 'error'
              ? t('voiceError', 'Error')
              : stateLabel}
          </p>
        </div>
      )}

      {/* Conversation Display */}
      {(userTranscript || assistantText) && (
        <div className="space-y-2 rounded-lg bg-gray-50 p-3">
          {/* User Message */}
          {userTranscript && (
            <div className="border-l-4 border-green-500 pl-3">
              <p className="text-xs font-semibold text-green-700">
                {t('voiceYou', 'You')}
              </p>
              <p className="text-sm text-gray-800">{userTranscript}</p>
            </div>
          )}

          {/* Assistant Message */}
          {assistantText && (
            <div className="border-l-4 border-blue-500 pl-3">
              <p className="text-xs font-semibold text-blue-700">
                {t('voiceAssistant', 'Assistant')}
              </p>
              <p className="text-sm text-gray-800">{assistantText}</p>
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="rounded-lg bg-red-50 p-3">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      {/* Instructions */}
      {isVoiceChatActive && currentState === 'listening' && (
        <div className="text-xs text-gray-600 italic">
          {t(
            'voiceChatInstructions',
            'Speak naturally. AI will respond with voice.',
          )}
        </div>
      )}
    </div>
  );
}
