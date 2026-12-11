'use client';

import React from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';

interface VoiceToTextButtonProps {
  isRecording: boolean;
  transcript: string;
  error: string | null;
  isProcessing: boolean;
  onStart: () => void;
  onStop: () => void;
  onClear: () => void;
  t: (key: string, fallback: string) => string;
}

export function VoiceToTextButton({
  isRecording,
  transcript,
  error,
  isProcessing,
  onStart,
  onStop,
  onClear,
  t,
}: VoiceToTextButtonProps) {
  return (
    <div className="flex flex-col gap-2">
      {/* Button */}
      <button
        type="button"
        onClick={isRecording ? onStop : onStart}
        disabled={isProcessing}
        title={
          isRecording
            ? t('voiceStopMessage', 'Stop recording message')
            : t('voiceSpeakMessage', 'Speak a message')
        }
        aria-label={
          isRecording
            ? t('voiceStopMessage', 'Stop recording message')
            : t('voiceSpeakMessage', 'Speak a message')
        }
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
          isRecording
            ? 'bg-orange-500 text-white hover:bg-orange-600'
            : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
        }`}
      >
        {isProcessing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isRecording ? (
          <Square className="h-4 w-4" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
        <span>
          {isRecording
            ? t('voiceRecording', 'Recording...')
            : t('voiceSpeakMessage', 'Speak Message')}
        </span>
      </button>

      {/* Transcript Display */}
      {transcript && (
        <div className="flex items-start gap-2 rounded-lg bg-orange-50 p-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-600">
              {t('voiceTranscript', 'Transcript:')}
            </p>
            <p className="text-sm text-gray-900">{transcript}</p>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 text-xs text-orange-600 hover:text-orange-800"
          >
            {t('voiceClear', 'Clear')}
          </button>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="rounded-lg bg-red-50 p-3">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}
    </div>
  );
}
