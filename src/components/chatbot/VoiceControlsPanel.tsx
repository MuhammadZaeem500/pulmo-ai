'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { VoiceInputButton } from './VoiceInputButton';
import { VoiceToTextButton } from './VoiceToTextButton';
import { TwoWayVoiceChatButton } from './TwoWayVoiceChatButton';

interface VoiceControlsPanelProps {
  activeMode: 'none' | 'dictation' | 'voice-to-text' | 'two-way';
  onModeChange: (mode: 'none' | 'dictation' | 'voice-to-text' | 'two-way') => void;
  onClose: () => void;

  // Voice Dictation Props
  dictationState: {
    isListening: boolean;
    transcript: string;
    interimTranscript: string;
    error: string | null;
    isProcessing: boolean;
  };
  onDictationStart: () => void;
  onDictationStop: () => void;
  onDictationClear: () => void;

  // Voice-to-Text Props
  voiceToTextState: {
    isRecording: boolean;
    transcript: string;
    error: string | null;
    isProcessing: boolean;
  };
  onVoiceToTextStart: () => void;
  onVoiceToTextStop: () => void;
  onVoiceToTextClear: () => void;

  // Two-Way Voice Chat Props
  twoWayState: {
    currentState: 'idle' | 'listening' | 'processing' | 'speaking' | 'error';
    userTranscript: string;
    assistantText: string;
    error: string | null;
    isVoiceChatActive: boolean;
    isMuted: boolean;
  };
  onTwoWayStart: () => void;
  onTwoWayStop: () => void;
  onTwoWayToggleMute: () => void;
  onTwoWayInterrupt: () => void;

  t: (key: string, fallback: string) => string;
}

export function VoiceControlsPanel({
  activeMode,
  onModeChange,
  onClose,
  dictationState,
  onDictationStart,
  onDictationStop,
  onDictationClear,
  voiceToTextState,
  onVoiceToTextStart,
  onVoiceToTextStop,
  onVoiceToTextClear,
  twoWayState,
  onTwoWayStart,
  onTwoWayStop,
  onTwoWayToggleMute,
  onTwoWayInterrupt,
  t,
}: VoiceControlsPanelProps) {
  const [showInstructions, setShowInstructions] = useState(true);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {t('voiceFeatures', '🎤 Voice Features')}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            title={t('close', 'Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-6 p-6">
          {/* Instructions */}
          {showInstructions && (
            <div className="rounded-lg bg-blue-50 p-4 border border-blue-200">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="font-semibold text-blue-900 text-sm mb-2">
                    {t('voiceInstructions', 'Three Voice Modes Available')}
                  </h3>
                  <ul className="text-xs text-blue-800 space-y-1">
                    <li>
                      <strong>Voice Input:</strong> {t('voiceInputDesc', 'Transcribe to text field for editing before sending')}
                    </li>
                    <li>
                      <strong>Speak Message:</strong> {t('voiceToTextDesc', 'Record and send as text message (AI responds in text only)')}
                    </li>
                    <li>
                      <strong>Voice Chat:</strong> {t('voiceChatDesc', 'Two-way conversation where both you and AI speak')}
                    </li>
                  </ul>
                </div>
                <button
                  onClick={() => setShowInstructions(false)}
                  className="shrink-0 text-xs text-blue-600 hover:text-blue-800 ml-4"
                >
                  {t('hide', 'Hide')}
                </button>
              </div>
            </div>
          )}

          {/* Mode Selector - Buttons to switch between modes */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onModeChange('dictation')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeMode === 'dictation'
                  ? 'bg-blue-500 text-white'
                  : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
              }`}
            >
              {t('voiceInput', '🎤 Voice Input')}
            </button>
            <button
              onClick={() => onModeChange('voice-to-text')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeMode === 'voice-to-text'
                  ? 'bg-orange-500 text-white'
                  : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
              }`}
            >
              {t('voiceSpeakMessage', '🎙️ Speak Message')}
            </button>
            <button
              onClick={() => onModeChange('two-way')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeMode === 'two-way'
                  ? 'bg-green-500 text-white'
                  : 'bg-green-100 text-green-700 hover:bg-green-200'
              }`}
            >
              {t('voiceChat', '☎️ Voice Chat')}
            </button>
          </div>

          {/* Voice Mode Controls */}
          <div className="space-y-4 min-h-[200px]">
            {activeMode === 'dictation' && (
              <VoiceInputButton
                isListening={dictationState.isListening}
                transcript={dictationState.transcript}
                interimTranscript={dictationState.interimTranscript}
                error={dictationState.error}
                isProcessing={dictationState.isProcessing}
                onStart={onDictationStart}
                onStop={onDictationStop}
                onClear={onDictationClear}
                t={t}
              />
            )}

            {activeMode === 'voice-to-text' && (
              <VoiceToTextButton
                isRecording={voiceToTextState.isRecording}
                transcript={voiceToTextState.transcript}
                error={voiceToTextState.error}
                isProcessing={voiceToTextState.isProcessing}
                onStart={onVoiceToTextStart}
                onStop={onVoiceToTextStop}
                onClear={onVoiceToTextClear}
                t={t}
              />
            )}

            {activeMode === 'two-way' && (
              <TwoWayVoiceChatButton
                isVoiceChatActive={twoWayState.isVoiceChatActive}
                currentState={twoWayState.currentState}
                userTranscript={twoWayState.userTranscript}
                assistantText={twoWayState.assistantText}
                error={twoWayState.error}
                isMuted={twoWayState.isMuted}
                onStart={onTwoWayStart}
                onStop={onTwoWayStop}
                onToggleMute={onTwoWayToggleMute}
                onInterrupt={onTwoWayInterrupt}
                t={t}
              />
            )}

            {activeMode === 'none' && (
              <div className="flex items-center justify-center h-[200px] text-gray-500">
                <p className="text-sm">
                  {t('selectVoiceMode', 'Select a voice mode to get started')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
