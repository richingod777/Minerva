import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Mic, MicOff, RotateCcw } from 'lucide-react';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface VoiceInputHelperProps {
  value: string;
  onChange: (nextText: string) => void;
  disabled?: boolean;
  defaultDurationSeconds?: number;
  durationOptions?: number[];
  label?: string;
  compact?: boolean;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function formatClock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VoiceInputHelper: React.FC<VoiceInputHelperProps> = ({
  value,
  onChange,
  disabled = false,
  defaultDurationSeconds = 90,
  durationOptions = [60, 90, 120],
  label = '語音輸入助手',
  compact = false,
}) => {
  const [speechSupported, setSpeechSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isRecording, setIsRecording] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(defaultDurationSeconds);
  const [secondsLeft, setSecondsLeft] = useState(defaultDurationSeconds);
  const [interimPreview, setInterimPreview] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const prefixTextRef = useRef<string>('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup stop errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopRecording = (reasonNote?: string) => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setIsRecording(false);
    setInterimPreview('');
    if (reasonNote) {
      setStatusNote(reasonNote);
    }
  };

  // Stop recording cleanly if parent disables the input
  useEffect(() => {
    if (disabled && isRecording) {
      stopRecording();
    }
  }, [disabled, isRecording]);

  // Recording countdown timer tick
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Auto-stop recording when countdown reaches 00:00
  useEffect(() => {
    if (isRecording && secondsLeft === 0) {
      stopRecording('單次錄音倒數結束，已自動停止並保留辨識文字。');
    }
  }, [isRecording, secondsLeft]);

  // Reset expired timer cleanly if parent clears the draft text after submitting
  useEffect(() => {
    if (!isRecording && value === '' && secondsLeft === 0) {
      setSecondsLeft(selectedDuration);
      setStatusNote(null);
    }
  }, [value, isRecording, secondsLeft, selectedDuration]);

  const startRecording = () => {
    if (disabled) return;
    const SR = getSpeechRecognitionCtor();
    if (!SR) {
      setSpeechSupported(false);
      setErrorMsg('目前瀏覽器不支援 Web Speech API，請改用鍵盤輸入或更換為 Chrome／Edge／Safari 瀏覽器。');
      return;
    }

    setErrorMsg(null);
    setStatusNote(null);
    const activeDuration = secondsLeft > 0 ? secondsLeft : selectedDuration;
    if (secondsLeft === 0) {
      setSecondsLeft(selectedDuration);
    }

    // Preserve any text already written by the student before starting speech input
    prefixTextRef.current = value.trim();

    try {
      const rec = new SR();
      rec.lang = 'zh-TW';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }
        setInterimPreview(interimChunk);

        const combinedSpoken = `${finalChunk}${interimChunk}`.trim();
        if (combinedSpoken) {
          const prefix = prefixTextRef.current;
          const nextValue = prefix ? `${prefix} ${combinedSpoken}` : combinedSpoken;
          onChangeRef.current(nextValue);
        }
      };

      rec.onerror = (event) => {
        setIsRecording(false);
        setInterimPreview('');
        recognitionRef.current = null;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg('無法存取麥克風權限，請於瀏覽器網址列允許麥克風後再試，或直接打字輸入。');
        } else if (event.error === 'no-speech') {
          setStatusNote('尚未偵測到語音輸入，請靠近麥克風再試一次。');
        } else if (event.error === 'audio-capture') {
          setErrorMsg('找不到可用的麥克風裝置，請確認收音設備連接正常。');
        } else {
          setErrorMsg('語音辨識暫時中斷，已保留目前文字內容，您可繼續錄音或直接編輯。');
        }
      };

      rec.onend = () => {
        setIsRecording(false);
        setInterimPreview('');
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setIsRecording(true);
      setSecondsLeft(activeDuration);
    } catch {
      setIsRecording(false);
      setErrorMsg('無法啟動語音辨識服務，請改用鍵盤文字輸入。');
    }
  };

  const handleToggle = () => {
    if (isRecording) {
      stopRecording('已停止錄音，文字已同步至輸入框，您可以繼續手動編修。');
    } else {
      startRecording();
    }
  };

  const handleSelectDuration = (sec: number) => {
    if (isRecording) return;
    setSelectedDuration(sec);
    setSecondsLeft(sec);
    setStatusNote(null);
  };

  const handleResetTimer = () => {
    if (isRecording) return;
    setSecondsLeft(selectedDuration);
    setStatusNote(null);
    setErrorMsg(null);
  };

  const isLowTime = isRecording && secondsLeft <= 15;
  const countdownRatio = selectedDuration > 0 ? Math.max(0, Math.min(100, (secondsLeft / selectedDuration) * 100)) : 0;

  return (
    <section
      aria-label={label}
      className={`rounded-xl border ${
        isRecording ? 'border-[#C49A3D] bg-[#FFFDF8]' : 'border-[#D8D2C3] bg-[#F7F5EE]'
      } ${compact ? 'p-3.5' : 'p-4'} space-y-2.5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Support Status & Label (explicit icon + text, never hue-only) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-[#0D1B2A]">{label}</span>
          <span className="text-xs text-[#82909E]" aria-hidden="true">
            ·
          </span>
          {!speechSupported ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A63A3A]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              瀏覽器不支援 Web Speech API（請使用文字輸入）
            </span>
          ) : isRecording ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A63A3A]">
              <span className="h-2 w-2 rounded-full bg-[#A63A3A] animate-pulse" aria-hidden="true" />
              即時語音轉文字中（繁體中文 zh-TW）
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E6B4B]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              支援 Web Speech API（繁體中文 zh-TW）
            </span>
          )}
        </div>

        {/* Right: Recording Countdown Timer & Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {!isRecording && speechSupported && durationOptions.length > 1 && (
            <div className="flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-0.5" role="group" aria-label="設定錄音倒數上限">
              {durationOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectDuration(opt)}
                  aria-pressed={selectedDuration === opt}
                  className={`rounded-md px-2 py-1 text-xs font-mono tabular-nums transition-colors cursor-pointer disabled:opacity-45 ${
                    selectedDuration === opt
                      ? 'bg-[#FFFFFF] font-semibold text-[#0D1B2A]'
                      : 'text-[#526071] hover:text-[#0D1B2A]'
                  }`}
                >
                  {opt}秒
                </button>
              ))}
            </div>
          )}

          {/* Countdown Clock */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums ${
              isLowTime
                ? 'border-[#A63A3A] bg-[#FFF5F5] text-[#A63A3A]'
                : isRecording
                ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#C49A3D]'
                : 'border-[#D8D2C3] bg-[#FFFFFF] text-[#0D1B2A]'
            }`}
            aria-label={`錄音倒數計時器，剩餘 ${secondsLeft} 秒`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{formatClock(secondsLeft)}</span>
          </div>

          {!isRecording && secondsLeft !== selectedDuration && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleResetTimer}
              title="重設錄音倒數時間"
              aria-label="重設錄音倒數時間"
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] px-2.5 text-xs text-[#3B4A5A] hover:bg-[#ECE8DD] cursor-pointer disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={!speechSupported || disabled}
            onClick={handleToggle}
            aria-pressed={isRecording}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              isRecording
                ? 'bg-[#A63A3A] text-[#FFFFFF] hover:bg-[#8E2F2F]'
                : 'bg-[#0D1B2A] text-[#F7F5EE] hover:bg-[#13263B]'
            }`}
          >
            {isRecording ? (
              <>
                <MicOff className="h-4 w-4 shrink-0" />
                停止錄音
              </>
            ) : (
              <>
                <Mic className="h-4 w-4 shrink-0 text-[#C49A3D]" />
                開始語音輸入
              </>
            )}
          </button>
        </div>
      </div>

      {/* Countdown Progress Bar */}
      {speechSupported && (
        <div
          role="progressbar"
          aria-label="錄音剩餘時間進度條"
          aria-valuemin={0}
          aria-valuemax={selectedDuration}
          aria-valuenow={secondsLeft}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECE8DD]"
        >
          <div
            className={`h-full transition-all duration-300 ${
              isLowTime ? 'bg-[#A63A3A]' : isRecording ? 'bg-[#C49A3D]' : 'bg-[#0D1B2A]/40'
            }`}
            style={{ width: `${countdownRatio}%` }}
          />
        </div>
      )}

      {isRecording && (
        <div
          aria-live="polite"
          className="rounded-lg border border-[#C49A3D]/40 bg-[#FFFFFF] px-3 py-2 text-xs text-[#3B4A5A]"
        >
          <span className="font-semibold text-[#967121]">即時辨識預覽：</span>
          <span>{interimPreview ? interimPreview : '請對著麥克風清楚說出你的觀點或資料編號...'}</span>
        </div>
      )}

      {statusNote && !errorMsg && (
        <div aria-live="polite" className="text-xs text-[#526071]">
          {statusNote}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] px-3 py-2 text-xs text-[#A63A3A]"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </section>
  );
};
