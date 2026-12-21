import { useCallback, useEffect, useRef, useState } from 'react';

// Speech recognition via the browser Web Speech API (Chrome / Edge).
// Honest failure handling: if the API or the microphone is unavailable the
// hook reports it instead of pretending to listen.

const SRClass =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export function useSpeechRecognition({ lang, onFinal }) {
  const [supported] = useState(!!SRClass);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const recRef = useRef(null);
  const finalRef = useRef('');
  const langRef = useRef(lang);
  langRef.current = lang;
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setInterim('');
    if (!SRClass) {
      setError('unsupported');
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('no-microphone-api');
      return false;
    }
    // Request microphone permission explicitly first so we can report a
    // clear, honest error if it is denied.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      setError(err?.name === 'NotAllowedError' ? 'permission-denied' : 'microphone-error');
      return false;
    }
    try {
      const rec = new SRClass();
      recRef.current = rec;
      rec.lang = langRef.current;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      finalRef.current = '';
      rec.onresult = (e) => {
        let fin = '';
        let intr = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) fin += r[0].transcript;
          else intr += r[0].transcript;
        }
        if (fin) finalRef.current += fin;
        setInterim(intr || fin);
      };
      rec.onerror = (e) => {
        setError(e.error || 'recognition-error');
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        setInterim('');
        const t = finalRef.current.trim();
        if (t && onFinalRef.current) onFinalRef.current(t);
      };
      rec.start();
      setListening(true);
      return true;
    } catch {
      setError('start-failed');
      return false;
    }
  }, []);

  useEffect(() => () => {
    try {
      recRef.current?.abort();
    } catch {
      /* ignore */
    }
  }, []);

  return { supported, listening, interim, error, start, stop, setError };
}
