"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

// A API de ditado do navegador não está nos tipos padrão; só o que usamos.
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult:
    ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;
const getRecognition = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const BLOCKED = "O navegador bloqueou o microfone. Libere o acesso no cadeado ao lado do endereço e tente de novo.";
const MIC_ERRORS: Record<string, string> = {
  "not-allowed": BLOCKED,
  "service-not-allowed": BLOCKED,
  "no-speech": "Não ouvi nada. Fale mais perto do microfone.",
  "audio-capture": "Nenhum microfone encontrado neste computador.",
  network: "Sem conexão com o serviço de voz do navegador. Você pode digitar o texto.",
};

/**
 * Ditado em pt-BR. `onLive` recebe o texto falado até agora (inclui o trecho ainda provisório);
 * `onDone` recebe o texto final quando a pessoa para de falar.
 */
export function useDictation({ onLive, onDone }: { onLive: (text: string) => void; onDone: (text: string) => void }) {
  const rec = useRef<Recognition | null>(null);
  const handlers = useRef({ onLive, onDone });
  useLayoutEffect(() => {
    handlers.current = { onLive, onDone };
  });
  const [supported] = useState(() => typeof window !== "undefined" && !!getRecognition());
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => rec.current?.stop(), []);

  function start() {
    const Ctor = getRecognition();
    if (!Ctor || rec.current) return;
    setError("");
    let final = "";
    const r = new Ctor();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += `${piece.trim()} `;
        else interim += piece;
      }
      handlers.current.onLive((final + interim).trim());
    };
    r.onerror = (e) => setError(MIC_ERRORS[e.error] ?? "O ditado parou por um erro. Tente de novo ou digite o texto.");
    r.onend = () => {
      rec.current = null;
      setListening(false);
      handlers.current.onDone(final.trim());
    };
    rec.current = r;
    r.start();
    setListening(true);
  }

  const stop = () => rec.current?.stop();

  return { supported, listening, error, start, stop };
}
