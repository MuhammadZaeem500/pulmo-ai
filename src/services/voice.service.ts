import axios from "axios";
import api from "./api";

function extensionForMimeType(mimeType: string): string {
  const type = mimeType.split(";")[0].trim().toLowerCase();

  if (type.includes("mp4") || type.includes("m4a")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("wav")) return "wav";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  return "webm";
}

/**
 * Sends a recorded clip to the backend, which proxies ElevenLabs Speech-to-Text.
 * The browser never sees the ElevenLabs API key.
 */
export async function transcribeVoice(
  audioBlob: Blob,
  language?: string,
): Promise<string> {
  const formData = new FormData();
  formData.append(
    "audio",
    audioBlob,
    `voice-message.${extensionForMimeType(audioBlob.type)}`,
  );

  if (language) {
    formData.append("language", language);
  }

  try {
    const response = await api.post<{ text?: string }>(
      "/patient/chatbot/voice/transcribe",
      formData,
      {
        timeout: 60_000,
        // The shared axios instance defaults to JSON. Because axios converts a
        // FormData payload to JSON when the request declares a JSON content
        // type, this must be overridden so the audio is sent as multipart and
        // the browser can add the multipart boundary.
        headers: { "Content-Type": "multipart/form-data" },
      },
    );

    return response.data?.text?.trim() ?? "";
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const payload = error.response?.data as
        | { message?: string }
        | undefined;
      const detail = payload?.message?.trim();
      const statusSuffix = status ? ` (HTTP ${status})` : "";

      // Surface the backend reason in the console instead of an opaque axios
      // error, while the UI keeps showing the localized friendly message.
      throw new Error(
        detail
          ? `Voice transcription failed${statusSuffix}: ${detail}`
          : `Voice transcription failed${statusSuffix}.`,
      );
    }

    throw error;
  }
}

/**
 * Fetches synthesized speech audio for an assistant response.
 * Returns an audio Blob that the caller can play with an object URL.
 */
export async function synthesizeSpeech(
  text: string,
  language?: string,
): Promise<Blob> {
  const response = await api.post<Blob>(
    "/patient/chatbot/voice/speak",
    { text, language },
    {
      responseType: "blob",
      timeout: 90_000,
      headers: { Accept: "audio/mpeg" },
    },
  );

  return response.data;
}
