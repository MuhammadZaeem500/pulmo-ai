"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { FormEvent, InputHTMLAttributes, MouseEvent } from "react";
import {
  Plus,
  Paperclip,
  Send,
  PanelLeftOpen,
  X,
  Calendar,
  CheckCircle2,
  Trash2,
  Edit2,
  Check,
  MoreVertical,
  Sparkles,
  Bookmark,
  FileText,
  Download,
  Eye,
  RefreshCw,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Loader2,
} from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { transcribeVoice, synthesizeSpeech } from "@/services/voice.service";
import { useToast } from "@/hooks/useToast";
import { getLocalizedErrorMessage } from "@/lib/error";
import { parseMarkdown, renderMarkdown } from "@/lib/markdown";

type Slot = {
  date: string;
  time: string;
  iso: string;
  dateKey?: string;
};

type Doctor = {
  id: string;
  doctorId?: string;
  fullName: string;
  specialization: string;
  hospitalAffiliation?: string | null;
  consultationHours?: string | null;
  bookedSlots?: string[];
  availableSlots?: Slot[];
};

type Attachment = {
  id: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  url?: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  specialization?: string;
  doctors?: Doctor[];
  attachment?: Attachment | null;
  localFile?: File;
};

type ChatSessionItem = {
  id: string;
  title: string;
  updatedAt: string;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

const AVAILABILITY_URL = (doctorId: string) =>
  `${API_BASE_URL}/patient/appointments/doctors/${doctorId}/available-slots`;

const APPOINTMENT_URL = `${API_BASE_URL}/patient/appointments`;

const AUDIO_INPUT_STORAGE_KEY = "pulmoai.audioInputDevice";

/**
 * Names used by common virtual/loopback audio drivers. When one of these is the
 * system default input, Chrome records what the speakers play (music, calls,
 * keyboard noise) instead of the user's voice.
 */
const VIRTUAL_AUDIO_INPUT =
  /(blackhole|loopback|soundflower|virtual|aggregate|stereo mix|obs|vb-audio|voicemeeter|teams audio|zoom audio|soundtap)/i;

/**
 * ElevenLabs Scribe reports non-speech audio as a bracketed tag, e.g.
 * "[instrumental music]" or "[keyboard clicking]". Those are not user speech.
 */
const NON_SPEECH_TRANSCRIPT = /^\[[^\]]+\]$/;

type RecordingPurpose = "dictation" | "send" | "conversation";
type VoiceChatPhase = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

/** Recorder formats in preference order; the first supported one is used. */
const PREFERRED_RECORDING_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/wav",
];

/**
 * Voice-activity detection for voice chat mode. Peak amplitudes are 0..1 from
 * the analyser; a turn ends after a short silence once speech was heard.
 */
const VAD_SPEECH_THRESHOLD = 0.08;
const VAD_SILENCE_MS = 1500;
const VAD_NO_SPEECH_TIMEOUT_MS = 12_000;
const VAD_MAX_TURN_MS = 60_000;

/**
 * A 1-sample silent WAV. Playing it inside the click handler unlocks audio
 * playback on Safari/iOS so the assistant reply can autoplay later, after the
 * async transcribe -> chat -> TTS chain has left the user gesture.
 */
const SILENT_WAV =
  "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

function pickRecordingMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return undefined;
  }
  return PREFERRED_RECORDING_MIME_TYPES.find((type) =>
    MediaRecorder.isTypeSupported(type),
  );
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function speakWithBrowser(text: string, language: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      reject(new Error("Browser speech synthesis is not available."));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.onend = () => resolve();
    utterance.onerror = (event) => {
      reject(new Error(`Browser speech synthesis failed: ${event.error}.`));
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * `fetch` rejects with a TypeError when the connection cannot be established
 * (for example, while `nest start --watch` is recompiling). A single short
 * retry keeps a just-transcribed voice turn from being lost to a dev restart.
 */
async function fetchWithRetry(
  input: string,
  init: RequestInit,
  retries = 1,
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fetch(input, init);
    } catch (err) {
      lastError = err;
      const isNetworkError = err instanceof TypeError;

      if (!isNetworkError || attempt === retries) break;
      await delay(700);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Network request failed.");
}

/** Text input that takes focus when it mounts (used for inline rename). */
function FocusOnMountInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  return <input ref={inputRef} {...props} />;
}

export default function ChatbotPage() {
  const { t, langCode } = useLocale();
  const toast = useToast();
  const { error: showVoiceToastError, info: showVoiceToastInfo } = toast;
  
  const [message, setMessage] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatSessionItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Selected date per doctor: Record<doctorId, "YYYY-MM-DD">
  const [selectedDates, setSelectedDates] = useState<Record<string, string>>(
    {},
  );
  // Selected slot ISO per doctor
  const [selectedSlots, setSelectedSlots] = useState<Record<string, string>>(
    {},
  );
  const [bookingStatus, setBookingStatus] = useState<Record<string, string>>(
    {},
  );
  const [bookingErrors, setBookingErrors] = useState<Record<string, string>>(
    {},
  );
  const [bookingConfirmations, setBookingConfirmations] = useState<
    Record<string, string>
  >({});
  const [slotLoading, setSlotLoading] = useState<Record<string, boolean>>({});

  // Voice chat state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [preparingIndex, setPreparingIndex] = useState<number | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [audioInputs, setAudioInputs] = useState<
    { deviceId: string; label: string }[]
  >([]);
  const [selectedInputId, setSelectedInputId] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const requestedDoctorsRef = useRef<Set<string>>(new Set());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micAudioContextRef = useRef<AudioContext | null>(null);
  const micFrameRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autoSpeakQueueRef = useRef<string | null>(null);
  const playbackGenerationRef = useRef(0);

  /**
   * Voice features, all backed by the NestJS voice API:
   * - dictation: record -> /voice/transcribe -> append text to the input box
   * - send:      record -> /voice/transcribe -> send to the chatbot
   * - voice chat: loop of record -> transcribe -> chatbot -> /voice/speak -> play
   */
  const [recordingPurpose, setRecordingPurpose] =
    useState<RecordingPurpose | null>(null);
  const recordingPurposeRef = useRef<RecordingPurpose | null>(null);
  const [voiceChatActive, setVoiceChatActive] = useState(false);
  const voiceChatActiveRef = useRef(false);
  const [voiceChatPhase, setVoiceChatPhase] = useState<VoiceChatPhase>("idle");
  const vadRef = useRef({ startedAt: 0, heardSpeech: false, lastVoiceAt: 0 });
  const playbackDoneRef = useRef<(() => void) | null>(null);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const listenForVoiceTurnRef = useRef<() => void>(() => {});

  const getToken = useCallback(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("accessToken") || localStorage.getItem("token") || "";
  }, []);

  const fetchChatSessions = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/patient/chatbot/sessions`, {
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      if (!response.ok) {
        throw new Error("Unable to load chat history.");
      }

      const data = await response.json();
      setChatHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch chat history:", err);
      toast.fromError(err, "failedLoadChatHistory", "Couldn't load your chat history.");
    }
  }, [getToken, toast]);

  const refreshAudioInputs = useCallback(async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return [];
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((device) => device.kind === "audioinput" && device.deviceId)
        .map((device, index) => ({
          deviceId: device.deviceId,
          label:
            device.label ||
            `${t("voiceMicrophone", "Microphone")} ${index + 1}`,
        }));

      setAudioInputs(inputs);
      return inputs;
    } catch (err) {
      console.error("Could not list microphones:", err);
      return [];
    }
  }, [t]);

  const applySelectedInput = useCallback((deviceId: string) => {
    setSelectedInputId(deviceId);

    if (typeof window === "undefined") return;

    if (deviceId) {
      localStorage.setItem(AUDIO_INPUT_STORAGE_KEY, deviceId);
    } else {
      localStorage.removeItem(AUDIO_INPUT_STORAGE_KEY);
    }
  }, []);

  /**
   * Opens the microphone and, on first use, automatically avoids a virtual or
   * loopback input (which records system audio instead of the speaker's voice).
   */
  const acquireMicrophone = useCallback(async (): Promise<MediaStream> => {
    const baseConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem(AUDIO_INPUT_STORAGE_KEY)
        : null;

    let stream: MediaStream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: saved
          ? { ...baseConstraints, deviceId: { exact: saved } }
          : baseConstraints,
      });
    } catch (err) {
      if (!saved) throw err;

      // The saved device was unplugged; fall back to the system default.
      localStorage.removeItem(AUDIO_INPUT_STORAGE_KEY);
      setSelectedInputId("");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: baseConstraints,
      });
    }

    const devices = await refreshAudioInputs();
    const track = stream.getAudioTracks()[0];
    const activeId = track?.getSettings().deviceId ?? "";
    const activeLabel =
      track?.label ??
      devices.find((device) => device.deviceId === activeId)?.label ??
      "";

    if (!saved && VIRTUAL_AUDIO_INPUT.test(activeLabel)) {
      const realDevice = devices.find(
        (device) => !VIRTUAL_AUDIO_INPUT.test(device.label),
      );

      if (realDevice) {
        stream.getTracks().forEach((t) => t.stop());
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { ...baseConstraints, deviceId: { exact: realDevice.deviceId } },
        });
        localStorage.setItem(AUDIO_INPUT_STORAGE_KEY, realDevice.deviceId);
        setSelectedInputId(realDevice.deviceId);
        return stream;
      }

      showVoiceToastError(
        t(
          "voiceVirtualMicWarning",
          "Your current microphone looks like a virtual/system-audio device. Choose your real microphone below.",
        ),
      );
    }

    if (activeId) {
      setSelectedInputId(activeId);
      if (!saved) localStorage.setItem(AUDIO_INPUT_STORAGE_KEY, activeId);
    }

    return stream;
  }, [refreshAudioInputs, showVoiceToastError, t]);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem(AUDIO_INPUT_STORAGE_KEY)
        : null;

    // Restoring a device-local preference after hydration (localStorage is
    // unavailable during SSR), so this one-off setState is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setSelectedInputId(saved);
  }, []);

  useEffect(() => {
    // Syncs with an external system (the browser's device list).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshAudioInputs();

    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;

    const handleDeviceChange = () => {
      void refreshAudioInputs();
    };

    mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      mediaDevices.removeEventListener("devicechange", handleDeviceChange);
    };
  }, [refreshAudioInputs]);

  const fetchDoctorSlots = useCallback(async (doctorId: string) => {
    requestedDoctorsRef.current.add(doctorId);

    setSlotLoading((prev) => ({ ...prev, [doctorId]: true }));

    try {
      const response = await fetch(AVAILABILITY_URL(doctorId), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      const responseText = await response.text();
      interface AvailabilityResponse {
        message?: string;
        consultationHours?: string;
        bookedSlots?: string[];
        availableSlots?: Slot[];
        data?: {
          consultationHours?: string;
          bookedSlots?: string[];
          availableSlots?: Slot[];
        };
      }
      let data: AvailabilityResponse = {};

      try {
        data = responseText ? (JSON.parse(responseText) as AvailabilityResponse) : {};
      } catch {
        throw new Error("Invalid availability response from server.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to fetch consultation times.");
      }

      const result = data.data || data;
      const consultationHours = result.consultationHours || "";
      const bookedSlots = Array.isArray(result.bookedSlots)
        ? result.bookedSlots
        : [];
      const availableSlots = Array.isArray(result.availableSlots)
        ? result.availableSlots
        : [];

      setMessages((prev) =>
        prev.map((msg) => {
          if (!msg.doctors) return msg;

          return {
            ...msg,
            doctors: msg.doctors.map((doctor) =>
              (doctor.id || doctor.doctorId) === doctorId
                ? {
                    ...doctor,
                    consultationHours,
                    bookedSlots,
                    availableSlots,
                  }
                : doctor,
            ),
          };
        }),
      );

      // Default the date picker to the first date that actually has slots.
      const firstDateKey = availableSlots[0]?.dateKey;
      if (firstDateKey) {
        setSelectedDates((prev) =>
          prev[doctorId] ? prev : { ...prev, [doctorId]: firstDateKey },
        );
      }
    } catch (err) {
      console.error("Availability fetch failed:", err);
      toast.fromError(err, "failedLoadSlots", "Couldn't load available times for this doctor.");
    } finally {
      setSlotLoading((prev) => ({ ...prev, [doctorId]: false }));
    }
  }, [getToken, toast]);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/patient/chatbot/sessions`, {
      headers: {
        Authorization: `Bearer ${getToken()}`,
      },
    })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load chat history.");
        return response.json();
      })
      .then((data) => {
        if (active) setChatHistory(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Failed to fetch chat history:", err);
        if (active) toast.fromError(err, "failedLoadChatHistory", "Couldn't load your chat history.");
      });
    return () => {
      active = false;
    };
    // `toast` changes with the language; switching language must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getToken]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    const doctors = messages.flatMap((msg) => msg.doctors || []);

    doctors.forEach((doctor) => {
      const docId = doctor.id || doctor.doctorId;
      if (!docId || requestedDoctorsRef.current.has(docId)) return;

      // The chatbot already returns real, filtered slots. Keep them so the UI
      // matches exactly what the AI proposed instead of re-fetching a broader
      // unfiltered list.
      if (
        Array.isArray(doctor.availableSlots) &&
        doctor.availableSlots.length > 0
      ) {
        requestedDoctorsRef.current.add(docId);
        return;
      }

      void fetchDoctorSlots(docId);
    });
  }, [messages, fetchDoctorSlots]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleRefreshSlots = async (doctorId: string) => {
    try {
      requestedDoctorsRef.current.delete(doctorId);
      await fetchDoctorSlots(doctorId);
    } catch (err) {
      toast.fromError(err, "failedLoadSlots", "Couldn't load available times for this doctor.");
    }
  };

  // Slots come from the backend so the UI, the AI and the booking endpoint
  // always agree on what is actually available.
  const getSlotsForDate = (doctor: Doctor, dateKey: string): Slot[] => {
    if (!dateKey) return [];
    return (doctor.availableSlots ?? []).filter(
      (slot) => slot.dateKey === dateKey,
    );
  };

  const handleSelectSession = async (sessionId: string) => {
    setActiveSessionId(sessionId);
    setShowHistory(false);
    setIsLoading(true);
    setOpenMenuId(null);
    setError("");

    setSelectedSlots({});
    setSelectedDates({});
    setBookingStatus({});
    requestedDoctorsRef.current.clear();

    try {
      const response = await fetch(
        `${API_BASE_URL}/patient/chatbot/sessions/${sessionId}/messages`,
        {
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Unable to load this conversation.");
      }

      const data = await response.json();
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load session messages:", err);
      const message = getLocalizedErrorMessage(
        err,
        t,
        "chatbotLoadConversationFailed",
        "Unable to load this conversation.",
      );
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setShowHistory(false);
    setAttachedFile(null);
    setError("");
    setSelectedSlots({});
    setSelectedDates({});
    setBookingStatus({});
    requestedDoctorsRef.current.clear();

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openFilePreview = async (file: File) => {
    setPreviewFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPreviewText("");
    setPreviewLoading(false);

    const fileName = file.name.toLowerCase();
    const isText =
      file.type.startsWith("text/") ||
      fileName.endsWith(".txt") ||
      fileName.endsWith(".csv");

    if (isText) {
      setPreviewLoading(true);
      try {
        setPreviewText(await file.text());
      } catch (err) {
        console.error("Failed to read file:", err);
        setPreviewText(
          t("chatbotReadFileFailed", "Unable to read this file."),
        );
      } finally {
        setPreviewLoading(false);
      }
    }
  };

  const closeFilePreview = () => {
    setPreviewFile(null);
    setPreviewUrl("");
    setPreviewText("");
    setPreviewLoading(false);
  };

  const handleOpenSavedAttachment = async (attachment: Attachment) => {
    try {
      setError("");
      if (!attachment.url) throw new Error("Attachment URL is missing.");

      const response = await fetch(`${API_BASE_URL}${attachment.url}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });

      if (!response.ok) throw new Error(`Unable to load attachment.`);

      const blob = await response.blob();
      const file = new File([blob], attachment.fileName, {
        type: attachment.mimeType || blob.type || "application/octet-stream",
      });

      await openFilePreview(file);
    } catch (err) {
      console.error("Attachment preview error:", err);
      toast.fromError(err, "failedOpenAttachment", "Unable to open this attachment.");
    }
  };

  const isPdfFile = (file: File) =>
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImageFile = (file: File) =>
    file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
  const isTextFile = (file: File) =>
    file.type.startsWith("text/") || /\.(txt|csv)$/i.test(file.name);

  const handleRenameChat = async (sessionId: string, e?: FormEvent) => {
    e?.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/patient/chatbot/sessions/${sessionId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
          },
          body: JSON.stringify({ title: newTitle.trim() }),
        },
      );

      if (!response.ok) throw new Error("Unable to rename conversation.");

      setChatHistory((prev) =>
        prev.map((chat) =>
          chat.id === sessionId ? { ...chat, title: newTitle.trim() } : chat,
        ),
      );

      setEditingSessionId(null);
      setNewTitle("");
      setOpenMenuId(null);
      toast.success(t("toastChatRenamed", "Chat renamed"));
    } catch (err) {
      console.error("Rename failed:", err);
      toast.fromError(err, "failedRenameChat", "Unable to rename this chat.");
    }
  };

  const handleDeleteChat = async (
    sessionId: string,
    e: MouseEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    if (
      !confirm(
        t(
          "confirmDeleteChat",
          "Are you sure you want to delete this conversation?",
        ),
      )
    )
      return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/patient/chatbot/sessions/${sessionId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${getToken()}` },
        },
      );

      if (!response.ok) throw new Error("Unable to delete conversation.");

      setChatHistory((prev) => prev.filter((chat) => chat.id !== sessionId));
      if (activeSessionId === sessionId) handleNewChat();
      setOpenMenuId(null);
      toast.success(t("toastChatDeleted", "Conversation deleted"));
    } catch (err) {
      console.error("Delete failed:", err);
      toast.fromError(err, "failedDeleteChat", "Unable to delete this conversation.");
    }
  };

  /** One reusable element, so a playback unlock in a click handler sticks. */
  const getPlayer = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = "auto";
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  /**
   * Must run synchronously inside a click handler. Plays a silent clip on the
   * shared element so later programmatic playback is not blocked by autoplay
   * policies (notably Safari/iOS).
   */
  const unlockAudioPlayback = useCallback(() => {
    const audio = getPlayer();
    if (audio.src && !audio.paused) return;
    audio.src = SILENT_WAV;
    void audio.play().catch(() => {});
  }, [getPlayer]);

  const releasePlaybackAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    // Settle any pending playText() so callers awaiting it never hang.
    const done = playbackDoneRef.current;
    playbackDoneRef.current = null;
    done?.();
  }, []);

  const stopPlayback = useCallback(() => {
    playbackGenerationRef.current += 1;
    releasePlaybackAudio();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIndex(null);
    setPreparingIndex(null);
  }, [releasePlaybackAudio]);

  const releaseMediaStream = useCallback(() => {
    if (micFrameRef.current !== null) {
      cancelAnimationFrame(micFrameRef.current);
      micFrameRef.current = null;
    }

    micAnalyserRef.current = null;

    if (micAudioContextRef.current) {
      void micAudioContextRef.current.close().catch(() => {});
      micAudioContextRef.current = null;
    }

    setMicLevel(0);
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
  }, []);

  const playText = useCallback(
    async (text: string, index: number) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      stopPlayback();
      const playbackGeneration = playbackGenerationRef.current;
      setPreparingIndex(index);

      try {
        const audioBlob = await synthesizeSpeech(trimmed, langCode);
        if (playbackGeneration !== playbackGenerationRef.current) return;
        if (!audioBlob.size) {
          throw new Error("Voice synthesis returned an empty audio response.");
        }

        const url = URL.createObjectURL(audioBlob);
        const audio = getPlayer();
        audio.pause();
        audio.src = url;

        audioUrlRef.current = url;

        setPreparingIndex(null);
        setSpeakingIndex(index);
        await new Promise<void>((resolve, reject) => {
          playbackDoneRef.current = resolve;
          audio.onended = () => resolve();
          audio.onerror = () => {
            const mediaError = audio.error;
            reject(
              new Error(
                mediaError
                  ? `Audio element playback failed (media error ${mediaError.code}): ${mediaError.message}`
                  : "Audio element playback failed with an unknown media error.",
              ),
            );
          };
          void audio.play().catch(reject);
        });
        playbackDoneRef.current = null;
        if (playbackGeneration === playbackGenerationRef.current) {
          releasePlaybackAudio();
          setSpeakingIndex(null);
        }
      } catch (err) {
        if (playbackGeneration !== playbackGenerationRef.current) return;

        console.error(
          "ElevenLabs voice playback failed; trying browser speech synthesis:",
          err,
        );
        releasePlaybackAudio();
        setPreparingIndex(null);
        setSpeakingIndex(index);

        try {
          await speakWithBrowser(trimmed, langCode);
          if (playbackGeneration === playbackGenerationRef.current) {
            setSpeakingIndex(null);
          }
        } catch (fallbackError) {
          if (playbackGeneration !== playbackGenerationRef.current) return;

          console.error("Browser speech synthesis fallback failed:", fallbackError);
          setSpeakingIndex(null);
          setPreparingIndex(null);
          showVoiceToastError(
            t(
              "voicePlaybackFailed",
              "We could not play the spoken response. Please try again.",
            ),
          );
        }
      }
    },
    [
      getPlayer,
      langCode,
      releasePlaybackAudio,
      showVoiceToastError,
      stopPlayback,
      t,
    ],
  );

  /**
   * Sends a message to the chatbot. Resolves with the assistant's reply text,
   * or null when the request failed (or another request is in flight).
   */
  const sendChatMessage = async (
    userMessage: string,
    fileToSend: File | null,
    options: { skipAutoSpeak?: boolean } = {},
  ): Promise<string | null> => {
    if (isLoading) return null;

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: userMessage || t("uploadedMedicalReport", "Uploaded medical report"),
        localFile: fileToSend || undefined,
      },
    ]);

    setIsLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("symptomText", userMessage);
      formData.append(
        "timeZone",
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Karachi",
      );
      if (activeSessionId) formData.append("sessionId", activeSessionId);
      if (fileToSend) formData.append("file", fileToSend);

      const response = await fetchWithRetry(
        `${API_BASE_URL}/patient/chatbot/analyze-and-recommend`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${getToken()}` },
          body: formData,
        },
      );

      const responseText = await response.text();
      interface AnalyzePayload {
        message?: string;
        sessionId?: string;
        content?: string;
        specialization?: string;
        doctors?: Doctor[];
        attachment?: Attachment | null;
        booking?: {
          appointmentId?: string;
          doctorId?: string;
          doctorName?: string;
          iso?: string;
          date?: string;
          time?: string;
          status?: string;
        };
      }
      let data: AnalyzePayload = {};

      try {
        data = responseText ? (JSON.parse(responseText) as AnalyzePayload) : {};
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) throw new Error(data.message || "AI request failed.");

      if (data.sessionId && activeSessionId !== data.sessionId) {
        setActiveSessionId(data.sessionId);
        void fetchChatSessions();
      }

      const booking = data.booking;
      const bookedDoctorId = booking?.doctorId;

      if (booking && bookedDoctorId) {
        const confirmation =
          booking.date && booking.time
            ? `${booking.date} • ${booking.time}`
            : "";

        setBookingConfirmations((prev) => ({
          ...prev,
          [bookedDoctorId]: confirmation,
        }));
        setBookingStatus((prev) => ({
          ...prev,
          [bookedDoctorId]: "success",
        }));
        setBookingErrors((prev) => ({ ...prev, [bookedDoctorId]: "" }));
        setSelectedSlots((prev) => ({ ...prev, [bookedDoctorId]: "" }));
        requestedDoctorsRef.current.delete(bookedDoctorId);
      }

      const assistantReply =
        data.content || t("chatbotNoResponse", "I could not generate a response.");

      if (autoSpeak && !options.skipAutoSpeak && assistantReply.trim()) {
        autoSpeakQueueRef.current = assistantReply;
      }

      setMessages((prev) => {
        const updated = [...prev];
        let userMessageIndex = -1;

        for (let i = updated.length - 1; i >= 0; i--) {
          if (updated[i].role === "user" && updated[i].localFile) {
            userMessageIndex = i;
            break;
          }
        }

        if (userMessageIndex !== -1) {
          updated[userMessageIndex] = {
            ...updated[userMessageIndex],
            attachment: data.attachment || null,
            localFile: undefined,
          };
        }

        return [
          ...updated,
          {
            role: "assistant",
            content: assistantReply,
            specialization: data.specialization,
            doctors: Array.isArray(data.doctors)
              ? data.doctors.map((doctor) => {
                  const docId = doctor.id || doctor.doctorId || "";
                  return {
                    ...doctor,
                    id: docId,
                    availableSlots:
                      booking && docId === bookedDoctorId && booking.iso
                        ? (doctor.availableSlots ?? []).filter(
                            (slot) => slot.iso !== booking.iso,
                          )
                        : doctor.availableSlots,
                  };
                })
              : [],
          },
        ];
      });

      if (bookedDoctorId) {
        void fetchDoctorSlots(bookedDoctorId);
      }

      return assistantReply;
    } catch (err) {
      console.error("Chatbot request failed:", err);
      const failure = getLocalizedErrorMessage(err, t, "chatbotGenericError", "Something went wrong.");
      setError(failure);
      toast.error(t("toastMessageFailed", "Message not sent"), failure);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: t(
            "chatbotConnectionError",
            "Unable to process your request. Please check your connection and try again.",
          ),
        },
      ]);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  type TranscriptionResult =
    | { status: "ok"; text: string }
    | { status: "no-speech" }
    | { status: "failed" };

  /**
   * Uploads a recording to POST /patient/chatbot/voice/transcribe and reports
   * the outcome. Shows a toast unless `quietNoSpeech` suppresses the routine
   * "nothing was said" case (voice chat simply listens again).
   */
  const transcribeRecording = async (
    audioBlob: Blob,
    { quietNoSpeech = false }: { quietNoSpeech?: boolean } = {},
  ): Promise<TranscriptionResult> => {
    const noSpeechMessage = t(
      "voiceNoSpeechDetected",
      "No speech was detected. Check that the correct microphone is selected and try again.",
    );

    if (!audioBlob.size) {
      if (!quietNoSpeech) showVoiceToastError(noSpeechMessage);
      return { status: "no-speech" };
    }

    try {
      const transcript = (await transcribeVoice(audioBlob, langCode)).trim();

      if (!transcript || NON_SPEECH_TRANSCRIPT.test(transcript)) {
        if (!quietNoSpeech) showVoiceToastError(noSpeechMessage);
        return { status: "no-speech" };
      }

      return { status: "ok", text: transcript };
    } catch (err) {
      console.error("Voice transcription failed:", err);

      const detail = err instanceof Error ? err.message : "";
      if (/no speech/i.test(detail)) {
        if (!quietNoSpeech) showVoiceToastError(noSpeechMessage);
        return { status: "no-speech" };
      }

      showVoiceToastError(
        t(
          "voiceTranscriptionFailed",
          "We could not transcribe your recording. Please try again.",
        ),
        detail.replace(/^Voice transcription failed\s*/i, "").replace(/^\(HTTP \d+\):?\s*/, "") || undefined,
      );
      return { status: "failed" };
    }
  };

  /** Dictation: put the transcript into the input box for the user to edit. */
  const dictateIntoInput = async (audioBlob: Blob) => {
    try {
      setIsTranscribing(true);
      setError("");

      try {
        const result = await transcribeRecording(audioBlob);
        if (result.status !== "ok") return;

        setMessage((prev) =>
          prev.trim() ? `${prev.trimEnd()} ${result.text}` : result.text,
        );
        requestAnimationFrame(() => messageInputRef.current?.focus());
      } finally {
        setIsTranscribing(false);
      }
    } catch (err) {
      toast.fromError(err, "failedDictation", "Dictation failed. Please try again.");
    }
  };

  /** Speak & send: transcribe and send immediately as a chat message. */
  const transcribeAndSend = async (audioBlob: Blob) => {
    try {
      setIsTranscribing(true);
      setError("");

      try {
        const result = await transcribeRecording(audioBlob);
        if (result.status !== "ok") return;

        const reply = await sendChatMessage(result.text, null);

        // Keep the transcript in the input if the request could not be sent, so
        // the user does not have to repeat themselves.
        if (reply === null) setMessage(result.text);
      } finally {
        setIsTranscribing(false);
      }
    } catch (err) {
      toast.fromError(err, "failedTranscribe", "Couldn't transcribe your voice message.");
    }
  };

  const silentVoiceTurnsRef = useRef(0);
  const discardRecordingRef = useRef(false);
  const maxTurnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingCompleteRef = useRef<
    (blob: Blob, purpose: RecordingPurpose, heardSpeech: boolean) => void
  >(() => {});

  const stopVoiceChat = useCallback(() => {
    voiceChatActiveRef.current = false;
    silentVoiceTurnsRef.current = 0;
    setVoiceChatActive(false);
    setVoiceChatPhase("idle");

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      discardRecordingRef.current = true;
      recorder.stop();
    }

    stopPlayback();
  }, [stopPlayback]);

  /**
   * One voice chat turn: transcribe -> chatbot -> text-to-speech -> play, then
   * listen again while voice chat is still on.
   */
  const handleVoiceChatTurn = async (audioBlob: Blob) => {
    try {
      if (!voiceChatActiveRef.current) return;

      setVoiceChatPhase("transcribing");
      setIsTranscribing(true);
      let result: TranscriptionResult;
      try {
        result = await transcribeRecording(audioBlob, { quietNoSpeech: true });
      } finally {
        setIsTranscribing(false);
      }

      if (!voiceChatActiveRef.current) return;

      if (result.status === "failed") {
        // The toast already explains why; looping would only repeat the error.
        stopVoiceChat();
        return;
      }

      if (result.status === "no-speech") {
        listenForVoiceTurnRef.current();
        return;
      }

      silentVoiceTurnsRef.current = 0;
      setVoiceChatPhase("thinking");
      const reply = await sendChatMessage(result.text, null, {
        skipAutoSpeak: true,
      });

      if (!voiceChatActiveRef.current) return;

      if (reply === null) {
        stopVoiceChat();
        return;
      }

      setVoiceChatPhase("speaking");
      // -1: voice chat playback is not tied to a single bubble's Listen button.
      await playText(reply, -1);

      if (voiceChatActiveRef.current) listenForVoiceTurnRef.current();
    } catch (err) {
      toast.fromError(err, "failedVoiceChat", "Voice chat failed. Please try again.");
    }
  };

  const handleRecordingComplete = (blob: Blob, purpose: RecordingPurpose, heardSpeech: boolean) => {
    if (purpose === "conversation") {
      if (!voiceChatActiveRef.current) return;

      if (!heardSpeech || !blob.size) {
        silentVoiceTurnsRef.current += 1;
        if (silentVoiceTurnsRef.current >= 5) {
          stopVoiceChat();
          showVoiceToastInfo(
            t(
              "voiceChatEndedIdle",
              "Voice chat ended because no speech was heard.",
            ),
          );
          return;
        }
        listenForVoiceTurnRef.current();
        return;
      }

      void handleVoiceChatTurn(blob);
      return;
    }

    if (purpose === "dictation") {
      void dictateIntoInput(blob);
    } else {
      void transcribeAndSend(blob);
    }
  };

  // Always dispatch to the latest render's handlers, so a recording that
  // finishes after a re-render uses the current session id and state.
  useEffect(() => {
    recordingCompleteRef.current = handleRecordingComplete;
  });

  const showMicrophoneError = (err: unknown) => {
    const errorName = err instanceof Error ? err.name : "";

    if (errorName === "NotAllowedError" || errorName === "SecurityError") {
      showVoiceToastError(
        t(
          "voiceMicPermissionDenied",
          "Microphone access was denied. Please allow microphone permissions in your browser to use voice chat.",
        ),
      );
    } else if (
      errorName === "NotFoundError" ||
      errorName === "DevicesNotFoundError" ||
      errorName === "OverconstrainedError"
    ) {
      showVoiceToastError(
        t("voiceNoMicrophone", "No microphone was found on this device."),
      );
    } else if (errorName === "NotReadableError" || errorName === "AbortError") {
      showVoiceToastError(
        t(
          "voiceMicBusy",
          "Your microphone is in use by another app or could not be started.",
        ),
      );
    } else {
      console.error("Could not start voice recording:", err);
      showVoiceToastError(
        t(
          "voiceRecordingFailed",
          "Voice recording could not be started in this browser.",
        ),
      );
    }
  };

  const startRecording = async (purpose: RecordingPurpose) => {
    const existing = mediaRecorderRef.current;
    if (existing && existing.state !== "inactive") return;

    autoSpeakQueueRef.current = null;
    stopPlayback();

    if (
      typeof window === "undefined" ||
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      showVoiceToastError(
        window?.isSecureContext === false
          ? t(
              "voiceInsecureContext",
              "Microphone access requires HTTPS (or localhost).",
            )
          : t(
              "voiceUnsupported",
              "Voice recording is not supported in this browser.",
            ),
      );
      if (purpose === "conversation") stopVoiceChat();
      return;
    }

    recordingPurposeRef.current = purpose;
    setRecordingPurpose(purpose);
    discardRecordingRef.current = false;
    vadRef.current = {
      startedAt: performance.now(),
      heardSpeech: false,
      lastVoiceAt: 0,
    };

    try {
      // Chooses a real microphone and avoids virtual/loopback inputs that
      // capture system audio instead of the user's voice.
      const stream = await acquireMicrophone();
      mediaStreamRef.current = stream;

      // The user may have left voice chat while the permission prompt was up.
      if (purpose === "conversation" && !voiceChatActiveRef.current) {
        releaseMediaStream();
        recordingPurposeRef.current = null;
        setRecordingPurpose(null);
        return;
      }

      const mimeType = pickRecordingMimeType();
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      );

      const stopForVad = () => {
        if (recorder.state === "recording") recorder.stop();
      };

      // Feed a level meter (and, in voice chat, silence detection that ends
      // the turn automatically).
      let vadAvailable = false;
      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;

        if (AudioContextCtor) {
          const context = new AudioContextCtor();
          void context.resume().catch(() => {});
          const analyser = context.createAnalyser();
          analyser.fftSize = 512;
          context.createMediaStreamSource(stream).connect(analyser);
          micAudioContextRef.current = context;
          micAnalyserRef.current = analyser;
          vadAvailable = true;

          const samples = new Uint8Array(analyser.fftSize);
          let lastUpdate = 0;

          const tick = (timestamp: number) => {
            const active = micAnalyserRef.current;
            if (!active) return;

            active.getByteTimeDomainData(samples);
            let peak = 0;

            for (let i = 0; i < samples.length; i += 1) {
              const amplitude = Math.abs(samples[i] - 128) / 128;
              if (amplitude > peak) peak = amplitude;
            }

            if (timestamp - lastUpdate > 90) {
              lastUpdate = timestamp;
              setMicLevel((prev) => prev * 0.55 + peak * 0.45);
            }

            if (recordingPurposeRef.current === "conversation") {
              const vad = vadRef.current;
              const now = performance.now();
              if (peak > VAD_SPEECH_THRESHOLD) {
                vad.heardSpeech = true;
                vad.lastVoiceAt = now;
              }
              const elapsed = now - vad.startedAt;
              if (
                (vad.heardSpeech && now - vad.lastVoiceAt > VAD_SILENCE_MS) ||
                (!vad.heardSpeech && elapsed > VAD_NO_SPEECH_TIMEOUT_MS)
              ) {
                stopForVad();
                return;
              }
            }

            micFrameRef.current = requestAnimationFrame(tick);
          };

          micFrameRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // A missing Web Audio API must not block recording.
      }

      audioChunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event: Event) => {
        console.error("MediaRecorder error:", event);
        discardRecordingRef.current = true;
        if (recorder.state !== "inactive") recorder.stop();
        showVoiceToastError(
          t("voiceRecordingFailed", "Voice recording could not be started in this browser."),
        );
        if (purpose === "conversation") stopVoiceChat();
      };

      // onstop fires after the final dataavailable event, so every chunk is
      // in hand before the Blob is built.
      recorder.onstop = () => {
        const recordedBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });
        audioChunksRef.current = [];
        const heardSpeech = !vadAvailable || vadRef.current.heardSpeech;
        const discarded = discardRecordingRef.current;
        discardRecordingRef.current = false;

        // Always free this recording's own microphone tracks; only reset the
        // shared refs/state if no newer recording has taken over since.
        stream.getTracks().forEach((track) => track.stop());
        if (mediaRecorderRef.current === recorder) {
          if (maxTurnTimerRef.current) {
            clearTimeout(maxTurnTimerRef.current);
            maxTurnTimerRef.current = null;
          }
          releaseMediaStream();
          recordingPurposeRef.current = null;
          setRecordingPurpose(null);
          setIsRecording(false);
        }

        if (discarded) return;

        if (!recordedBlob.size && purpose !== "conversation") {
          showVoiceToastError(
            t(
              "voiceEmptyRecording",
              "The recording was empty. Please hold the button a little longer and try again.",
            ),
          );
          return;
        }

        recordingCompleteRef.current(recordedBlob, purpose, heardSpeech);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);

      // rAF pauses in background tabs, so cap a voice chat turn with a timer.
      if (purpose === "conversation") {
        maxTurnTimerRef.current = setTimeout(stopForVad, VAD_MAX_TURN_MS);
      }
    } catch (err) {
      releaseMediaStream();
      recordingPurposeRef.current = null;
      setRecordingPurpose(null);
      setIsRecording(false);
      showMicrophoneError(err);
      if (purpose === "conversation") stopVoiceChat();
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      // A manual stop always means "I'm done talking".
      vadRef.current.heardSpeech = true;
      recorder.stop();
    } else {
      releaseMediaStream();
      recordingPurposeRef.current = null;
      setRecordingPurpose(null);
      setIsRecording(false);
    }
  };

  const listenForVoiceTurn = () => {
    if (!voiceChatActiveRef.current) return;
    setVoiceChatPhase("listening");
    void startRecording("conversation");
  };

  useEffect(() => {
    listenForVoiceTurnRef.current = listenForVoiceTurn;
  });

  /** Dictation / speak-and-send toggle. */
  const handleRecordClick = (purpose: "dictation" | "send") => {
    if (isRecording && recordingPurpose === purpose) {
      stopRecording();
      return;
    }
    if (isRecording || isTranscribing || voiceChatActive) return;
    unlockAudioPlayback();
    void startRecording(purpose);
  };

  const handleVoiceChatToggle = () => {
    if (voiceChatActive) {
      stopVoiceChat();
      return;
    }

    unlockAudioPlayback();
    voiceChatActiveRef.current = true;
    silentVoiceTurnsRef.current = 0;
    setVoiceChatActive(true);

    // Abandon an in-progress dictation instead of blocking voice chat, and
    // only re-acquire the mic once that recorder has fully stopped.
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      discardRecordingRef.current = true;
      recorder.addEventListener(
        "stop",
        () => listenForVoiceTurnRef.current(),
        { once: true },
      );
      recorder.stop();
    } else {
      listenForVoiceTurnRef.current();
    }
  };

  const handleSend = async (e: FormEvent) => {
    try {
      e.preventDefault();
      if ((!message.trim() && !attachedFile) || isLoading || isTranscribing) return;

      const userMessage = message.trim();
      const fileToSend = attachedFile;

      setMessage("");
      setAttachedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      await sendChatMessage(userMessage, fileToSend);
    } catch (err) {
      toast.fromError(err, "failedSendMessage", "Unable to send your message. Please try again.");
    }
  };

  const handleBookAppointment = async (doctorId: string) => {
    const chosenSlotIso = selectedSlots[doctorId];

    if (!chosenSlotIso) {
      setBookingErrors((prev) => ({
        ...prev,
        [doctorId]: t(
          "chatbotSelectTimeFirst",
          "Please select a consultation time first.",
        ),
      }));
      setBookingStatus((prev) => ({ ...prev, [doctorId]: "error" }));
      return;
    }

    try {
      setBookingStatus((prev) => ({ ...prev, [doctorId]: "booking" }));
      setBookingErrors((prev) => ({ ...prev, [doctorId]: "" }));

      const response = await fetch(APPOINTMENT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          doctorId,
          scheduledAt: chosenSlotIso,
          reason: "Referred via PulmoAI Symptom Chatbot",
        }),
      });

      const responseText = await response.text();
      interface BookingResponse {
        message?: string;
        data?: {
          display?: { date?: string; time?: string };
        };
      }
      let data: BookingResponse = {};

      try {
        data = responseText
          ? (JSON.parse(responseText) as BookingResponse)
          : {};
      } catch {
        throw new Error(
          t(
            "chatbotInvalidResponse",
            "The server returned an invalid response.",
          ),
        );
      }

      if (!response.ok)
        throw new Error(
          data.message ||
            t("bookingFailedTime", "Unable to book appointment."),
        );

      const display = data.data?.display;
      const confirmation =
        display?.date && display?.time
          ? `${display.date} • ${display.time}`
          : "";

      setBookingConfirmations((prev) => ({
        ...prev,
        [doctorId]: confirmation,
      }));
      toast.success(
        t("appointmentBookedSuccess", "Appointment booked successfully!"),
        confirmation || undefined,
      );
      setBookingStatus((prev) => ({ ...prev, [doctorId]: "success" }));
      setBookingErrors((prev) => ({ ...prev, [doctorId]: "" }));
      setSelectedSlots((prev) => ({ ...prev, [doctorId]: "" }));

      requestedDoctorsRef.current.delete(doctorId);
      await fetchDoctorSlots(doctorId);
    } catch (err) {
      const failure =
        err instanceof TypeError
          ? getLocalizedErrorMessage(err, t, "bookingFailedTime", "Unable to book appointment.")
          : err instanceof Error
            ? err.message
            : t("bookingFailedTime", "Unable to book appointment.");
      setBookingStatus((prev) => ({ ...prev, [doctorId]: "error" }));
      setBookingErrors((prev) => ({ ...prev, [doctorId]: failure }));
      toast.error(t("toastBookingFailed", "Booking failed"), failure);
    }
  };

  // Speak a freshly received assistant reply when auto-speak is enabled.
  useEffect(() => {
    const queued = autoSpeakQueueRef.current;
    if (!queued) return;

    const lastIndex = messages.length - 1;
    const last = messages[lastIndex];

    if (!last || last.role !== "assistant" || last.content !== queued) return;

    autoSpeakQueueRef.current = null;
    void playText(queued, lastIndex);
  }, [messages, playText]);

  // Release the microphone and any playing audio when leaving the page.
  useEffect(() => {
    return () => {
      voiceChatActiveRef.current = false;
      if (maxTurnTimerRef.current) clearTimeout(maxTurnTimerRef.current);
      stopPlayback();
      audioRef.current = null;

      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        try {
          recorder.stop();
        } catch {
          // The recorder was already stopped.
        }
      }

      if (micFrameRef.current !== null) {
        cancelAnimationFrame(micFrameRef.current);
        micFrameRef.current = null;
      }

      micAnalyserRef.current = null;

      if (micAudioContextRef.current) {
        void micAudioContextRef.current.close().catch(() => {});
        micAudioContextRef.current = null;
      }

      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [stopPlayback]);

  return (
    <>
      <div className="relative flex h-[calc(100dvh-7rem)] overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs sm:h-[calc(100dvh-8rem)] sm:rounded-2xl">
        {/* Chat History Sidebar */}
        <div
          className={`fixed inset-y-0 start-0 z-30 flex w-72 flex-col border-e border-gray-100 bg-white transition-transform duration-200 sm:w-80 lg:static lg:translate-x-0 ${
            showHistory
              ? "translate-x-0 shadow-2xl"
              : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 p-3 sm:p-4">
            <button
              onClick={handleNewChat}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#2F80ED] to-[#14B8A6] px-3 py-2.5 text-xs font-medium text-white shadow-xs transition-all hover:opacity-95 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              {t("newChat", "New Chat")}
            </button>

            <button
              onClick={() => setShowHistory(false)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2 sm:p-4">
            <p className="mb-2 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 sm:text-xs">
              <Bookmark className="h-3.5 w-3.5 text-blue-500" />
              {t("trackedChats", "Tracked Chats")}
            </p>

            {chatHistory.length === 0 ? (
              <p className="px-1 text-xs text-gray-400">
                {t("noPreviousChats", "No previous chats found.")}
              </p>
            ) : (
              chatHistory.map((chat) => (
                <div
                  key={chat.id}
                  className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs transition-colors sm:text-sm ${
                    activeSessionId === chat.id
                      ? "border-s-4 border-blue-600 bg-blue-50/80 font-semibold text-blue-600"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {editingSessionId === chat.id ? (
                    <form
                      onSubmit={(e) => void handleRenameChat(chat.id, e)}
                      className="flex w-full items-center gap-1"
                    >
                      <FocusOnMountInput
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-gray-900 outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSessionId(null)}
                        className="rounded p-1 text-gray-400 hover:bg-gray-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        onClick={() => void handleSelectSession(chat.id)}
                        className="flex flex-1 cursor-pointer items-center gap-2 truncate pe-6 text-start"
                      >
                        <Bookmark
                          className={`h-3.5 w-3.5 shrink-0 ${
                            activeSessionId === chat.id
                              ? "text-blue-600"
                              : "text-gray-300"
                          }`}
                        />
                        <span className="truncate">
                          {chat.title ||
                            t(
                              "respiratoryConsultation",
                              "Respiratory Consultation",
                            )}
                        </span>
                      </button>

                      <div className="absolute end-2 flex items-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(
                              openMenuId === chat.id ? null : chat.id,
                            );
                          }}
                          className="cursor-pointer rounded p-1 text-gray-400 hover:text-gray-600"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>

                        {openMenuId === chat.id && (
                          <div className="absolute end-0 top-6 z-10 w-28 rounded-lg border border-gray-200 bg-white py-1 text-xs shadow-lg">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSessionId(chat.id);
                                setNewTitle(chat.title);
                                setOpenMenuId(null);
                              }}
                              className="flex w-full cursor-pointer items-center gap-1.5 px-3 py-1.5 text-start text-gray-700 hover:bg-gray-50"
                            >
                              <Edit2 className="h-3 w-3" />
                              {t("rename", "Rename")}
                            </button>

                            <button
                              onClick={(e) => void handleDeleteChat(chat.id, e)}
                              className="flex w-full cursor-pointer items-center gap-1.5 px-3 py-1.5 text-start text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              {t("delete", "Delete")}
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {showHistory && (
          <button
            type="button"
            aria-label={t('closeHistory', 'Close chat history')}
            onClick={() => setShowHistory(false)}
            className="fixed inset-0 z-20 cursor-default bg-slate-900/30 backdrop-blur-xs lg:hidden"
          />
        )}

        {/* Main Chat Interface */}
        <div className="flex min-w-0 flex-1 flex-col bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-3 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                onClick={() => setShowHistory(true)}
                className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 lg:hidden"
                title="Toggle Sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-gray-900 sm:text-base">
                  {t("aiHealthcareChatbot", "AI Healthcare Chatbot")}
                </h1>
                <p className="truncate text-[11px] text-gray-500 sm:text-xs">
                  {t(
                    "askQuestionsSymptoms",
                    "Ask questions & discuss symptoms",
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopPlayback();
                setAutoSpeak((prev) => !prev);
              }}
              aria-pressed={autoSpeak}
              title={t(
                "voiceToggleResponses",
                "Toggle automatic spoken replies",
              )}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                autoSpeak
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {autoSpeak ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {autoSpeak
                  ? t("voiceResponsesOn", "Voice responses on")
                  : t("voiceResponsesOff", "Voice responses off")}
              </span>
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-gray-50/50 p-3 sm:p-6">
            {messages.length === 0 && (
              <div className="flex max-w-2xl items-start gap-3">
                <div className="space-y-2 rounded-2xl rounded-tl-sm border border-gray-100 bg-white p-3.5 text-xs leading-relaxed text-gray-800 shadow-xs sm:p-4 sm:text-sm">
                  <p>
                    {t(
                      "chatbotGreeting",
                      "Hello! I'm your healthcare assistant. How can I help you today? You can describe your symptoms or ask health-related questions. You can also attach a medical image or report.",
                    )}
                  </p>
                </div>
              </div>
            )}

            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex max-w-2xl flex-col gap-2 ${msg.role === "user" ? "ms-auto items-end" : "items-start"}`}
              >
                <div
                  className={`w-full rounded-2xl border p-3.5 text-xs leading-relaxed shadow-xs sm:p-4 sm:text-sm ${
                    msg.role === "user"
                      ? "rounded-tr-sm border-blue-500 bg-blue-500 text-white"
                      : "rounded-tl-sm border-gray-100 bg-white text-gray-800"
                  }`}
                >
                  {msg.content && (
                    <div className="text-xs leading-relaxed sm:text-sm">
                      {renderMarkdown(parseMarkdown(msg.content))}
                    </div>
                  )}

                  {msg.role === "assistant" && msg.content.trim() && (
                    <div className="mt-2 flex items-center gap-2">
                      {preparingIndex === index ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {t("voiceSynthesizing", "Preparing voice...")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (speakingIndex === index) {
                              stopPlayback();
                            } else {
                              void playText(msg.content, index);
                            }
                          }}
                          title={
                            speakingIndex === index
                              ? t("voiceStopPlayback", "Stop playback")
                              : t("voiceListen", "Listen")
                          }
                          className="inline-flex w-fit cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:bg-blue-100"
                        >
                          {speakingIndex === index ? (
                            <Square className="h-3 w-3" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          {speakingIndex === index
                            ? t("voiceStopPlayback", "Stop playback")
                            : t("voiceListen", "Listen")}
                        </button>
                      )}

                      {speakingIndex === index && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-blue-600">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-600" />
                          {t("voiceSpeaking", "Speaking...")}
                        </span>
                      )}
                    </div>
                  )}

                  {msg.localFile && (
                    <button
                      type="button"
                      onClick={() => void openFilePreview(msg.localFile!)}
                      className="mt-3 flex w-full items-center gap-3 rounded-xl border border-white/30 bg-white/10 p-3 text-start"
                    >
                      <FileText className="h-5 w-5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {msg.localFile.name}
                        </p>
                        <p className="text-[10px] opacity-75">
                          {t("previewAttachment", "Preview attachment")}
                        </p>
                      </div>
                      <Eye className="h-4 w-4 shrink-0" />
                    </button>
                  )}

                  {msg.attachment && (
                    <button
                      type="button"
                      onClick={() => void handleOpenSavedAttachment(msg.attachment!)}
                      className="mt-3 flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-start transition-colors hover:bg-gray-100"
                    >
                      <FileText className="h-5 w-5 shrink-0 text-blue-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-gray-800">
                          {msg.attachment.fileName}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {t("viewAttachment", "View attachment")}
                        </p>
                      </div>
                      <Eye className="h-4 w-4 shrink-0 text-gray-500" />
                    </button>
                  )}

                  {/* Doctor Cards */}
                  {msg.doctors && msg.doctors.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {msg.doctors.map((doc) => {
                        const docId = doc.id || doc.doctorId;
                        if (!docId) return null;

                        const status = bookingStatus[docId];
                        const selectedDate =
                          selectedDates[docId] ||
                          doc.availableSlots?.[0]?.dateKey ||
                          "";
                        const slots = getSlotsForDate(doc, selectedDate);
                        const availableDateKeys = Array.from(
                          new Set(
                            (doc.availableSlots ?? [])
                              .map((slot) => slot.dateKey)
                              .filter((value): value is string =>
                                Boolean(value),
                              ),
                          ),
                        );

                        return (
                          <div
                            key={docId}
                            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                          >
                            <div>
                              <p className="text-xs font-semibold text-gray-950 sm:text-sm">
                                {doc.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {doc.specialization}
                                {doc.hospitalAffiliation
                                  ? ` • ${doc.hospitalAffiliation}`
                                  : ""}
                              </p>
                              {doc.consultationHours && (
                                <div className="mt-2 space-y-1">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                    {t(
                                      "consultationHoursColon",
                                      "Consultation Hours:",
                                    )}
                                  </p>
                                  <ul className="grid grid-cols-1 gap-1 text-[11px] text-slate-700 sm:grid-cols-2">
                                    {doc.consultationHours
                                      .split(";")
                                      .map((daySchedule, idx) => {
                                        const [day, time] =
                                          daySchedule.split(":");
                                        if (!day || !time) return null;
                                        const isClosed = time
                                          .trim()
                                          .toLowerCase()
                                          .includes("closed");

                                        return (
                                          <li
                                            key={idx}
                                            className="flex items-center justify-between rounded-md border border-slate-200/60 bg-white px-2.5 py-1 shadow-2xs"
                                          >
                                            <span className="font-medium text-slate-900">
                                              {day.trim()}
                                            </span>
                                            <span
                                              className={
                                                isClosed
                                                  ? "font-medium text-rose-500"
                                                  : "text-slate-600"
                                              }
                                            >
                                              {time.trim()}
                                            </span>
                                          </li>
                                        );
                                      })}
                                  </ul>
                                </div>
                              )}
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                  {t(
                                    "step1SelectDate",
                                    "Step 1: Select Consultation Date",
                                  )}
                                </p>

                                <button
                                  type="button"
                                  onClick={() => void handleRefreshSlots(docId)}
                                  disabled={slotLoading[docId]}
                                  className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`h-3 w-3 ${slotLoading[docId] ? "animate-spin" : ""}`}
                                  />
                                  {t("refresh", "Refresh")}
                                </button>
                              </div>

                              <input
                                type="date"
                                value={selectedDate}
                                min={availableDateKeys[0]}
                                max={
                                  availableDateKeys[
                                    availableDateKeys.length - 1
                                  ]
                                }
                                onChange={(e) => {
                                  setSelectedDates((prev) => ({
                                    ...prev,
                                    [docId]: e.target.value,
                                  }));
                                  setSelectedSlots((prev) => ({
                                    ...prev,
                                    [docId]: "",
                                  }));
                                  setBookingErrors((prev) => ({
                                    ...prev,
                                    [docId]: "",
                                  }));
                                }}
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                              />

                              {availableDateKeys.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {availableDateKeys
                                    .slice(0, 6)
                                    .map((dateKey) => {
                                      const dateLabel =
                                        getSlotsForDate(doc, dateKey)[0]
                                          ?.date ?? dateKey;
                                      const isActive =
                                        selectedDate === dateKey;

                                      return (
                                        <button
                                          key={dateKey}
                                          type="button"
                                          onClick={() => {
                                            setSelectedDates((prev) => ({
                                              ...prev,
                                              [docId]: dateKey,
                                            }));
                                            setSelectedSlots((prev) => ({
                                              ...prev,
                                              [docId]: "",
                                            }));
                                            setBookingErrors((prev) => ({
                                              ...prev,
                                              [docId]: "",
                                            }));
                                          }}
                                          className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] transition-all ${
                                            isActive
                                              ? "border-blue-600 bg-blue-600 text-white"
                                              : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                                          }`}
                                        >
                                          {dateLabel}
                                        </button>
                                      );
                                    })}
                                </div>
                              )}
                            </div>

                            {selectedDate && (
                              <div className="space-y-2">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                  {t(
                                    "step2SelectTime",
                                    "Step 2: Select Available Time",
                                  )}
                                </p>

                                {slotLoading[docId] ? (
                                  <p className="flex items-center gap-2 text-xs text-slate-500">
                                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                    {t(
                                      "checkingSlots",
                                      "Checking consultation slots...",
                                    )}
                                  </p>
                                ) : slots.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {slots.map((slot) => {
                                      const isSelected =
                                        selectedSlots[docId] === slot.iso;

                                      return (
                                        <button
                                          key={slot.iso}
                                          type="button"
                                          onClick={() => {
                                            setSelectedSlots((prev) => ({
                                              ...prev,
                                              [docId]: slot.iso,
                                            }));
                                            setBookingStatus((prev) => ({
                                              ...prev,
                                              [docId]: "",
                                            }));
                                            setBookingErrors((prev) => ({
                                              ...prev,
                                              [docId]: "",
                                            }));
                                          }}
                                          className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] transition-all ${
                                            isSelected
                                              ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                                          }`}
                                        >
                                          {slot.time}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-slate-500">
                                    {t(
                                      "noSlotsForDate",
                                      "No available slots found for this date. All hours may be booked.",
                                    )}
                                  </p>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                              {status === "success" ? (
                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-600">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {t(
                                    "appointmentBookedBadge",
                                    "Appointment booked successfully",
                                  )}
                                  {bookingConfirmations[docId]
                                    ? ` — ${bookingConfirmations[docId]}`
                                    : ""}
                                </span>
                              ) : status === "booking" ? (
                                <span className="text-[11px] text-blue-600">
                                  {t(
                                    "bookingAppointment",
                                    "Booking your appointment...",
                                  )}
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500">
                                  {t(
                                    "selectDateTimePrompt",
                                    "Select a date and time slot to book.",
                                  )}
                                </span>
                              )}

                              {status !== "success" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleBookAppointment(docId)
                                  }
                                  disabled={
                                    !selectedSlots[docId] ||
                                    slotLoading[docId] ||
                                    status === "booking"
                                  }
                                  className="flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Calendar className="h-3 w-3" />
                                  {status === "booking"
                                    ? t("confirming", "Confirming...")
                                    : t(
                                        "confirmAndBook",
                                        "Confirm & Book",
                                      )}
                                </button>
                              )}
                            </div>

                            {status === "error" && (
                              <p className="text-[11px] text-red-600">
                                {bookingErrors[docId] ||
                                  t(
                                    "bookingFailedTime",
                                    "Booking failed. Please select another time.",
                                  )}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start gap-3">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-gray-100 bg-white p-3 text-xs text-gray-500 shadow-xs">
                  <Sparkles className="h-4 w-4 animate-spin text-blue-500" />
                  <span>
                    {t(
                      "analyzingSymptoms",
                      "Analyzing your symptoms and attachment...",
                    )}
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="text-center text-xs text-red-500">{error}</div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar & Attachment Preview */}
          <div className="border-t border-gray-100 bg-white p-2.5 sm:p-4">
            {attachedFile && (
              <div className="mx-auto mb-2 flex w-fit max-w-full items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-700">
                <button
                  type="button"
                  onClick={() => void openFilePreview(attachedFile)}
                  className="flex min-w-0 cursor-pointer items-center gap-2"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-xs truncate">{attachedFile.name}</span>
                  <span className="shrink-0 text-blue-500 underline">
                    {t("preview", "Preview")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAttachedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="ms-1 cursor-pointer font-bold text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {voiceChatActive ? (
              <div
                className="mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs"
                role="status"
                aria-live="polite"
              >
                {voiceChatPhase === "listening" && (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    <span className="font-medium text-red-600">
                      {t("voiceListening", "Listening...")}
                    </span>
                    <span
                      className="relative block h-1.5 w-16 overflow-hidden rounded-full bg-red-100"
                      aria-hidden="true"
                    >
                      <span
                        className="absolute inset-y-0 start-0 rounded-full bg-red-500 transition-[width] duration-100 ease-out"
                        style={{
                          width: `${Math.min(100, Math.round(micLevel * 160))}%`,
                        }}
                      />
                    </span>
                    <button
                      type="button"
                      onClick={stopRecording}
                      disabled={!isRecording}
                      className="rounded-md bg-white px-2 py-0.5 font-medium text-green-700 shadow-xs hover:bg-green-100 disabled:opacity-50"
                    >
                      {t("voiceSendNow", "Send now")}
                    </button>
                  </>
                )}
                {(voiceChatPhase === "transcribing" ||
                  voiceChatPhase === "thinking") && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                    <span className="font-medium text-blue-600">
                      {voiceChatPhase === "transcribing"
                        ? t("voiceTranscribing", "Transcribing...")
                        : t("voiceThinking", "Thinking...")}
                    </span>
                  </>
                )}
                {voiceChatPhase === "speaking" && (
                  <>
                    <Volume2 className="h-3.5 w-3.5 animate-pulse text-green-700" />
                    <span className="font-medium text-green-700">
                      {t("voiceSpeaking", "Speaking...")}
                    </span>
                    <button
                      type="button"
                      onClick={stopPlayback}
                      className="rounded-md bg-white px-2 py-0.5 font-medium text-green-700 shadow-xs hover:bg-green-100"
                    >
                      {t("voiceSkip", "Skip")}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={stopVoiceChat}
                  className="flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 font-medium text-white hover:bg-red-600"
                >
                  <Square className="h-3 w-3" />
                  {t("voiceExit", "End voice chat")}
                </button>
              </div>
            ) : (
              (isRecording || isTranscribing) && (
                <div className="mx-auto mb-2 flex w-fit items-center gap-2 rounded-lg px-3 py-1.5 text-xs">
                  {isRecording ? (
                    <>
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                      <span className="font-medium text-red-600">
                        {recordingPurpose === "dictation"
                          ? t("voiceDictating", "Dictating... tap the mic to stop")
                          : t("voiceListening", "Listening...")}
                      </span>
                      <span
                        className="relative ms-1 block h-1.5 w-16 overflow-hidden rounded-full bg-red-100"
                        aria-hidden="true"
                      >
                        <span
                          className="absolute inset-y-0 start-0 rounded-full bg-red-500 transition-[width] duration-100 ease-out"
                          style={{
                            width: `${Math.min(100, Math.round(micLevel * 160))}%`,
                          }}
                        />
                      </span>
                    </>
                  ) : (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                      <span className="font-medium text-blue-600">
                        {t("voiceTranscribing", "Transcribing...")}
                      </span>
                    </>
                  )}
                </div>
              )
            )}

            {audioInputs.length > 1 && (
              <div className="mx-auto mb-2 flex max-w-4xl items-center justify-end gap-1.5 px-1 text-[11px] text-gray-500">
                <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                <label htmlFor="voice-input-device" className="shrink-0">
                  {t("voiceMicrophone", "Microphone")}:
                </label>
                <select
                  id="voice-input-device"
                  value={selectedInputId}
                  onChange={(event) => applySelectedInput(event.target.value)}
                  disabled={isRecording || isTranscribing}
                  title={t(
                    "voiceSelectMicrophone",
                    "Choose which microphone to record with",
                  )}
                  className="max-w-55 truncate rounded-md border border-gray-200 bg-white px-1.5 py-0.5 text-[11px] text-gray-700 outline-none focus:border-blue-400 disabled:opacity-60"
                >
                  {!audioInputs.some(
                    (device) => device.deviceId === selectedInputId,
                  ) && (
                    <option value="">
                      {t("voiceDefaultMicrophone", "System default")}
                    </option>
                  )}
                  {audioInputs.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={(event) => void handleSend(event)} className="mx-auto max-w-4xl">
              <div className="relative flex items-center rounded-xl border border-gray-200 bg-white shadow-xs transition-all focus-within:border-blue-500">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const selectedFile = e.target.files?.[0];
                    if (!selectedFile) return;

                    const allowedExtensions = [
                      ".pdf",
                      ".jpg",
                      ".jpeg",
                      ".png",
                      ".webp",
                      ".docx",
                      ".txt",
                      ".csv",
                    ];
                    const extension = selectedFile.name
                      .slice(selectedFile.name.lastIndexOf("."))
                      .toLowerCase();

                    if (!allowedExtensions.includes(extension)) {
                      toast.warning(
                        t("toastFileRejected", "File not attached"),
                        t(
                          "chatbotUnsupportedFile",
                          "Supported files: PDF, JPG, PNG, WEBP, DOCX, TXT and CSV.",
                        ),
                      );
                      e.target.value = "";
                      return;
                    }

                    if (selectedFile.size > 10 * 1024 * 1024) {
                      toast.warning(
                        t("toastFileRejected", "File not attached"),
                        t(
                          "chatbotFileTooLarge",
                          "File size must be 10 MB or less.",
                        ),
                      );
                      e.target.value = "";
                      return;
                    }

                    setError("");
                    setAttachedFile(selectedFile);
                    toast.info(t("toastFileAttached", "File attached"), selectedFile.name);
                  }}
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.txt,.csv,image/jpeg,image/png,image/webp,application/pdf"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 cursor-pointer ps-3 pe-1 text-gray-400 transition-colors hover:text-blue-600"
                  title={t(
                    "attachMedicalReport",
                    "Attach a medical report",
                  )}
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <input
                  ref={messageInputRef}
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t(
                    "describeSymptomsOrAttach",
                    "Describe your symptoms or attach a medical file...",
                  )}
                  className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-gray-900 outline-hidden placeholder:text-gray-400 sm:py-3"
                />

                {/* Voice controls. All are type="button" so they never submit the form. */}
                <div className="relative z-10 flex shrink-0 items-center gap-1 px-1 sm:gap-1.5 sm:px-2">
                  <button
                    type="button"
                    onClick={() => handleRecordClick("dictation")}
                    disabled={
                      voiceChatActive ||
                      (isTranscribing && !isRecording) ||
                      (isRecording && recordingPurpose !== "dictation")
                    }
                    aria-pressed={isRecording && recordingPurpose === "dictation"}
                    title={t("voiceDictation", "Dictate into the message box")}
                    className={`flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5 disabled:cursor-not-allowed disabled:opacity-50 ${
                      isRecording && recordingPurpose === "dictation"
                        ? "animate-pulse bg-red-500 text-white"
                        : "bg-blue-50 text-blue-600 hover:bg-blue-100"
                    }`}
                  >
                    {isRecording && recordingPurpose === "dictation" ? (
                      <Square className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    <span className="hidden md:inline">
                      {t("voiceDictationLabel", "Dictate")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRecordClick("send")}
                    disabled={
                      voiceChatActive ||
                      isLoading ||
                      (isTranscribing && !isRecording) ||
                      (isRecording && recordingPurpose !== "send")
                    }
                    aria-pressed={isRecording && recordingPurpose === "send"}
                    title={t("voiceSpeakMessage", "Speak and send a message")}
                    className={`flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5 disabled:cursor-not-allowed disabled:opacity-50 ${
                      isRecording && recordingPurpose === "send"
                        ? "animate-pulse bg-orange-500 text-white"
                        : "bg-orange-50 text-orange-600 hover:bg-orange-100"
                    }`}
                  >
                    {isRecording && recordingPurpose === "send" ? (
                      <Square className="h-4 w-4" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden md:inline">
                      {t("voiceSpeakAndSend", "Speak & Send")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleVoiceChatToggle}
                    aria-pressed={voiceChatActive}
                    title={
                      voiceChatActive
                        ? t("voiceExit", "End voice chat")
                        : t("voiceChat", "Start a two-way voice conversation")
                    }
                    className={`flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5 ${
                      voiceChatActive
                        ? "bg-green-600 text-white hover:bg-green-700"
                        : "bg-green-50 text-green-600 hover:bg-green-100"
                    }`}
                  >
                    {voiceChatActive ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    <span className="hidden md:inline">
                      {voiceChatActive
                        ? t("voiceChatEnd", "End Chat")
                        : t("voiceChatStart", "Voice Chat")}
                    </span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || (!message.trim() && !attachedFile)}
                  aria-label={t("send", "Send")}
                  className="me-1.5 flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg bg-linear-to-r from-[#2F80ED] to-[#14B8A6] px-2.5 text-xs font-medium text-white shadow-xs transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                >
                  <span className="hidden sm:inline">{t("send", "Send")}</span>
                  <Send className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* File Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm sm:p-6">
          <button
            type="button"
            aria-label={t('closePreview', 'Close preview')}
            onClick={closeFilePreview}
            className="absolute inset-0 cursor-default"
          />
          <div
            className="relative flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-gray-900">
                    {previewFile.name}
                  </h2>
                  <p className="text-xs text-gray-400">
                    {t("filePreview", "File Preview")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeFilePreview}
                className="shrink-0 rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-red-500"
                title={t("closePreview", "Close Preview")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-1 min-h-0 items-center justify-center overflow-auto bg-gray-100 p-2 sm:p-4">
              {isPdfFile(previewFile) ? (
                <iframe
                  src={previewUrl}
                  title={`Preview of ${previewFile.name}`}
                  className="h-full w-full rounded-lg bg-white"
                />
              ) : isImageFile(previewFile) ? (
                // eslint-disable-next-line @next/next/no-img-element -- User-uploaded file preview (blob/data URL) is not suitable for next/image optimisation
                <img
                  src={previewUrl}
                  alt={previewFile.name}
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
              ) : isTextFile(previewFile) ? (
                <div className="h-full w-full overflow-auto rounded-lg bg-white">
                  {previewLoading ? (
                    <div className="flex h-full items-center justify-center text-sm text-gray-500">
                      {t("loadingFileContent", "Loading file content...")}
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap wrap-break-word p-4 font-mono text-xs text-gray-800 sm:p-6 sm:text-sm">
                      {previewText || t("emptyFile", "This file is empty.")}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-4 h-14 w-14 text-gray-400" />
                  <h3 className="font-semibold text-gray-800">
                    {t(
                      "previewNotAvailable",
                      "Preview is not available for this format yet.",
                    )}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    {t(
                      "downloadToView",
                      "You can download this file to view it.",
                    )}
                  </p>
                  <a
                    href={previewUrl}
                    download={previewFile.name}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700"
                  >
                    <Download className="h-4 w-4" />
                    {t("downloadFile", "Download File")}
                  </a>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between border-t border-gray-200 px-4 py-3">
              <p className="hidden text-xs text-gray-400 sm:block">
                {previewFile.name}
              </p>
              <button
                type="button"
                onClick={closeFilePreview}
                className="ms-auto rounded-lg bg-gray-900 px-5 py-2 text-sm text-white transition-colors hover:bg-gray-700"
              >
                {t("closePreview", "Close Preview")}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
