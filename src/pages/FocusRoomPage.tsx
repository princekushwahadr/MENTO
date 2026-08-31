import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Flame,
  Sparkles,
  Coffee,
  BookOpen,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ConfidenceRatingModal } from '../components/common/ConfidenceRatingModal';
import { api } from '../services/api';
import { StudySession } from '../types';

interface FocusRoomPageProps {
  initialSession?: StudySession;
  onNavigate: (page: string) => void;
}

export const FocusRoomPage: React.FC<FocusRoomPageProps> = ({ initialSession, onNavigate }) => {
  // Timer Modes
  const [timerMode, setTimerMode] = useState<'study' | 'break'>('study');
  const [studyDuration, setStudyDuration] = useState<number>(25 * 60); // 25 mins
  const [breakDuration, setBreakDuration] = useState<number>(5 * 60); // 5 mins
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Session & Scratchpad Notes
  const [topicName, setTopicName] = useState(initialSession?.topic || initialSession?.title || 'General Focus Session');
  const [subjectName, setSubjectName] = useState(initialSession?.subject || 'General');
  const [scratchpad, setScratchpad] = useState('');

  // Ambient Audio Synthesizer State (Web Audio API)
  const [activeSound, setActiveSound] = useState<'none' | 'white_noise' | 'rain' | 'binaural_alpha' | 'forest'>('none');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundNodesRef = useRef<any[]>([]);

  // Confidence Rating Modal upon session completion
  const [showRatingModal, setShowRatingModal] = useState(false);

  // Timer Tick
  useEffect(() => {
    let interval: any = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isRunning) {
      setIsRunning(false);
      triggerSessionEndNotification();
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft]);

  const triggerSessionEndNotification = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });
    if (timerMode === 'study') {
      setShowRatingModal(true);
    }
  };

  const handleStartPause = () => {
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeLeft(timerMode === 'study' ? studyDuration : breakDuration);
  };

  const switchMode = (mode: 'study' | 'break') => {
    setIsRunning(false);
    setTimerMode(mode);
    setTimeLeft(mode === 'study' ? studyDuration : breakDuration);
  };

  const selectPreset = (studyMins: number, breakMins: number) => {
    setIsRunning(false);
    setStudyDuration(studyMins * 60);
    setBreakDuration(breakMins * 60);
    setTimeLeft(timerMode === 'study' ? studyMins * 60 : breakMins * 60);
  };

  // Ambient Web Audio Synthesizer
  const stopAmbientAudio = () => {
    soundNodesRef.current.forEach((n) => {
      try {
        n.stop?.();
        n.disconnect?.();
      } catch (e) {}
    });
    soundNodesRef.current = [];
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setActiveSound('none');
  };

  const startAmbientSound = (type: 'white_noise' | 'rain' | 'binaural_alpha' | 'forest') => {
    stopAmbientAudio();

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      if (type === 'white_noise' || type === 'rain') {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0.0;

        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          // Pink / Brown filter for soothing acoustic profile
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= type === 'rain' ? 3.5 : 2.5;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = type === 'rain' ? 800 : 500;

        const gainNode = ctx.createGain();
        gainNode.gain.value = 0.15;

        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);

        noise.start();
        soundNodesRef.current.push(noise, filter, gainNode);
      } else if (type === 'binaural_alpha') {
        // 200 Hz Carrier + 210 Hz = 10 Hz Alpha wave focus beat
        const oscL = ctx.createOscillator();
        const oscR = ctx.createOscillator();
        oscL.type = 'sine';
        oscR.type = 'sine';
        oscL.frequency.value = 200;
        oscR.frequency.value = 210;

        const merger = ctx.createChannelMerger(2);
        const gainNode = ctx.createGain();
        gainNode.gain.value = 0.08;

        oscL.connect(merger, 0, 0);
        oscR.connect(merger, 0, 1);
        merger.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscL.start();
        oscR.start();
        soundNodesRef.current.push(oscL, oscR, merger, gainNode);
      }

      setActiveSound(type);
    } catch (e) {
      console.warn('Web Audio synthesis not allowed yet without user gesture:', e);
    }
  };

  useEffect(() => {
    return () => {
      stopAmbientAudio();
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRatingSubmit = async (rating: number, notes?: string) => {
    try {
      if (initialSession?.id) {
        await api.put(`/sessions/${initialSession.id}`, {
          completed: true,
          confidenceRating: rating,
          notes: notes || scratchpad,
        });
      }
      setShowRatingModal(false);
      switchMode('break');
    } catch (e) {
      console.error('Session rating save error:', e);
    }
  };

  const currentTotal = timerMode === 'study' ? studyDuration : breakDuration;
  const progressPercent = ((currentTotal - timeLeft) / currentTotal) * 100;

  return (
    <div
      className={`min-h-[calc(100vh-3.5rem)] p-4 sm:p-5 flex flex-col justify-between transition-colors duration-300 ${
        timerMode === 'study' ? 'bg-slate-900 text-white' : 'bg-slate-800 text-slate-100'
      }`}
    >
      {/* Top Bar: Topic Badge & Ambient Sound Controls */}
      <div className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">
                {subjectName}
              </span>
              <span className="text-white/40">•</span>
              <span className="text-[10px] font-semibold text-slate-300">Focus Mode</span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white font-outfit">{topicName}</h2>
          </div>
        </div>

        {/* Ambient Sound Synthesizer Buttons */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/5 border border-white/10 text-xs">
          <button
            onClick={() => (activeSound === 'none' ? startAmbientSound('rain') : stopAmbientAudio())}
            className={`px-2.5 py-1 rounded-md font-bold flex items-center gap-1 transition text-xs ${
              activeSound === 'none'
                ? 'text-slate-400 hover:text-white'
                : 'bg-indigo-600 text-white shadow-xs'
            }`}
          >
            {activeSound === 'none' ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            <span>Sound</span>
          </button>

          <button
            onClick={() => startAmbientSound('rain')}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
              activeSound === 'rain' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            🌧️ Rain
          </button>

          <button
            onClick={() => startAmbientSound('white_noise')}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
              activeSound === 'white_noise' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            🌊 Noise
          </button>

          <button
            onClick={() => startAmbientSound('binaural_alpha')}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
              activeSound === 'binaural_alpha' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            🧠 10Hz Alpha
          </button>
        </div>
      </div>

      {/* Center: Hero Timer Display */}
      <div className="max-w-md mx-auto w-full text-center my-auto py-6 space-y-4">
        {/* Mode Selector */}
        <div className="inline-flex p-0.5 rounded-lg bg-white/10 border border-white/10">
          <button
            onClick={() => switchMode('study')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold transition ${
              timerMode === 'study'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Deep Focus
          </button>
          <button
            onClick={() => switchMode('break')}
            className={`px-4 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1 ${
              timerMode === 'break'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Coffee className="w-3 h-3" />
            Rest Break
          </button>
        </div>

        {/* Big Digit Display */}
        <div className="relative py-2">
          <div className="text-6xl sm:text-7xl md:text-8xl font-black font-mono tracking-tight text-white select-none drop-shadow-sm">
            {formatTime(timeLeft)}
          </div>
          <div className="h-1 w-48 mx-auto bg-white/10 rounded-full overflow-hidden mt-4">
            <div
              className={`h-full transition-all duration-1000 ${
                timerMode === 'study' ? 'bg-indigo-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-center gap-3">
          <button
            id="focus-timer-reset-btn"
            onClick={handleReset}
            className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border border-white/10 transition"
            aria-label="Reset timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            id="focus-timer-toggle-btn"
            onClick={handleStartPause}
            className={`px-6 py-2.5 rounded-lg font-bold text-xs flex items-center gap-2 shadow-xs transition-transform active:scale-95 ${
              isRunning
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                : timerMode === 'study'
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 fill-current" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Start Session
              </>
            )}
          </button>

          <button
            id="focus-finish-session-btn"
            onClick={() => {
              setIsRunning(false);
              setShowRatingModal(true);
            }}
            className="p-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 transition"
            title="Complete & Rate Session"
          >
            <CheckCircle2 className="w-4 h-4" />
          </button>
        </div>

        {/* Preset Duration Pills */}
        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-bold text-slate-400">
          <span>Presets:</span>
          <button
            onClick={() => selectPreset(25, 5)}
            className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-white"
          >
            25/5m
          </button>
          <button
            onClick={() => selectPreset(50, 10)}
            className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-white"
          >
            50/10m
          </button>
          <button
            onClick={() => selectPreset(90, 15)}
            className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-white"
          >
            90/15m
          </button>
        </div>
      </div>

      {/* Bottom Scratchpad */}
      <div className="max-w-2xl mx-auto w-full pt-2">
        <div className="p-3 rounded-lg bg-white/5 border border-white/10">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Focus Scratchpad & Derivation Notes
          </label>
          <textarea
            value={scratchpad}
            onChange={(e) => setScratchpad(e.target.value)}
            placeholder="Jot down active recall checkpoints, formula derivations, or quick formulas..."
            rows={2}
            className="w-full text-xs bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none resize-none"
          />
        </div>
      </div>

      {/* Post-Session Rating Modal */}
      {showRatingModal && (
        <ConfidenceRatingModal
          isOpen={showRatingModal}
          onClose={() => setShowRatingModal(false)}
          topicTitle={topicName}
          subjectName={subjectName}
          onRateSubmit={handleRatingSubmit}
        />
      )}
    </div>
  );
};
