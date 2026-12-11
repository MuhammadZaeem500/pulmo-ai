'use client';

import React from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';

interface VoiceInputButtonProps {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  isProcessing: boolean;
  onStart: () => void;
  onStop: () => void;
  onClear: () => void;
  t: (key: string, fallback: string) => string;
}

export function VoiceInputButton({
  isListening,
  transcript,
  interimTranscript,
  error,
  isProcessing,
  onStart,
  onStop,
  onClear,
  t,
}: VoiceInputButtonProps) {
  return (
    <div className="flex flex-col gap-2">
      {/* Button */}
      <button
        type="button"
        onClick={isListening ? onStop : onStart}
        disabled={isProcessing}
        title={
          isListening
            ? t('voiceStopDictation', 'Stop dictation')
            : t('voiceStartDictation', 'Start voice dictation')
        }
        aria-label={
          isListening
            ? t('voiceStopDictation', 'Stop dictation')
            : t('voiceStartDictation', 'Start voice dictation')
        }
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
          isListening
            ? 'bg-red-500 text-white hover:bg-red-600'
            : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
        }`}
      >
        {isProcessing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isListening ? (
          <Square className="h-4 w-4" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
        <span>
          {isListening
            ? t('voiceDictating', 'Dictating...')
            : t('voiceDictation', 'Voice Input')}
        </span>
      </button>

      {/* Live Transcript Display */}
      {(transcript || interimTranscript) && (
        <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-600">
              {t('voiceLiveTranscript', 'Live transcript:')}
            </p>
            <p className="text-sm text-gray-900">
              {transcript}
              {interimTranscript && (
                <span className="italic text-gray-500">{interimTranscript}</span>
              )}
            </p>
          </div>
          {transcript && (
            <button
              type="button"
              onClick={onClear}
              className="shrink-0 text-xs text-blue-600 hover:text-blue-800"
            >
              {t('voiceClear', 'Clear')}
            </button>
          )}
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
