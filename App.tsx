
import React, { useState, useCallback, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { SessionStatus, TranscriptionEntry } from './types';
import { decodeBase64, decodeAudioData, createPCMBlob } from './utils/audio-converters';
import VoiceVisualizer from './components/VoiceVisualizer';
import TranscriptionList from './components/TranscriptionList';
import VoiceSelector from './components/VoiceSelector';
import { Settings, MessageSquare, Mic2 } from 'lucide-react';

const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-12-2025';

const VOICES: Voice[] = [
  // Girls
  { name: 'Aoede', label: 'Aoede', gender: 'female', description: 'Bright & conversational' },
  { name: 'Kore', label: 'Kore', gender: 'female', description: 'Clear & energetic' },
  { name: 'Lyra', label: 'Lyra', gender: 'female', description: 'Dreamy & philosophical' },
  { name: 'Nova', label: 'Nova', gender: 'female', description: 'Energetic & cheerful' },
  { name: 'Ursa', label: 'Ursa', gender: 'female', description: 'Confident & warm' },
  // Boys
  { name: 'Charon', label: 'Charon', gender: 'male', description: 'Deep & authoritative' },
  { name: 'Fenrir', label: 'Fenrir', gender: 'male', description: 'Calm & resonant' },
  { name: 'Puck', label: 'Puck', gender: 'male', description: 'Friendly & approachable' },
  { name: 'Orion', label: 'Orion', gender: 'male', description: 'Steady & reliable' },
  { name: 'Pegasus', label: 'Pegasus', gender: 'male', description: 'Strong & inspiring' },
];

const App: React.FC = () => {
  const [status, setStatus] = useState<SessionStatus>(SessionStatus.IDLE);
  const [transcriptions, setTranscriptions] = useState<TranscriptionEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'history' | 'voices'>('voices');
  const [selectedVoice, setSelectedVoice] = useState<Voice>(VOICES[0]); // Default to Aoede
  const [textInput, setTextInput] = useState('');

  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const sessionRef = useRef<any>(null);
  const currentInputTranscription = useRef<string>('');
  const currentOutputTranscription = useRef<string>('');

  const cleanupSession = useCallback(() => {
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) { console.debug('Error closing session', e); }
      sessionRef.current = null;
    }
    sessionPromiseRef.current = null;
    
    audioSourcesRef.current.forEach(source => { try { source.stop(); } catch(e) {} });
    audioSourcesRef.current.clear();
    nextStartTimeRef.current = 0;

    if (inputAudioCtxRef.current && inputAudioCtxRef.current.state !== 'closed') {
      inputAudioCtxRef.current.close().catch(console.error);
    }
    if (outputAudioCtxRef.current && outputAudioCtxRef.current.state !== 'closed') {
      outputAudioCtxRef.current.close().catch(console.error);
    }

    setStatus(SessionStatus.IDLE);
  }, []);

  const handleMessage = async (message: LiveServerMessage) => {
    if (message.serverContent?.outputTranscription) {
      currentOutputTranscription.current += message.serverContent.outputTranscription.text;
    } else if (message.serverContent?.inputTranscription) {
      currentInputTranscription.current += message.serverContent.inputTranscription.text;
    }

    if (message.serverContent?.turnComplete) {
      const uText = currentInputTranscription.current.trim();
      const mText = currentOutputTranscription.current.trim();
      
      if (uText || mText) {
        setTranscriptions(prev => {
          const newEntries = [...prev];
          if (uText) newEntries.push({ id: `u-${Date.now()}`, role: 'user', text: uText, timestamp: Date.now() });
          if (mText) newEntries.push({ id: `m-${Date.now()}`, role: 'model', text: mText, timestamp: Date.now() });
          return newEntries;
        });
      }

      currentInputTranscription.current = '';
      currentOutputTranscription.current = '';
    }

    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio && outputAudioCtxRef.current) {
      try {
        const audioBuffer = await decodeAudioData(
          decodeBase64(base64Audio),
          outputAudioCtxRef.current,
          24000,
          1
        );
        
        const source = outputAudioCtxRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(outputAudioCtxRef.current.destination);
        
        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioCtxRef.current.currentTime);
        source.start(nextStartTimeRef.current);
        nextStartTimeRef.current += audioBuffer.duration;
        
        audioSourcesRef.current.add(source);
        source.onended = () => audioSourcesRef.current.delete(source);
      } catch (err) {
        console.error("Audio playback error:", err);
      }
    }

    if (message.serverContent?.interrupted) {
      audioSourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
      audioSourcesRef.current.clear();
      nextStartTimeRef.current = 0;
    }
  };

  const startSession = async () => {
    try {
      setError(null);
      setStatus(SessionStatus.CONNECTING);

      if (!process.env.API_KEY) {
        throw new Error("API Key is missing.");
      }

      inputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      await inputAudioCtxRef.current.resume();
      await outputAudioCtxRef.current.resume();

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      sessionPromiseRef.current = ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
          onopen: () => {
            setStatus(SessionStatus.CONNECTED);
            const source = inputAudioCtxRef.current!.createMediaStreamSource(stream);
            const processor = inputAudioCtxRef.current!.createScriptProcessor(4096, 1, 1);
            
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPCMBlob(inputData);
              sessionPromiseRef.current?.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              }).catch(err => {
                console.debug("Input stream send error:", err);
              });
            };
            
            source.connect(processor);
            processor.connect(inputAudioCtxRef.current!.destination);
          },
          onmessage: handleMessage,
          onerror: (e: any) => {
            setError(`Network Error: ${e.message || 'Check connection'}.`);
            cleanupSession();
          },
          onclose: () => cleanupSession()
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice.name } }
          },
          systemInstruction: 'You are PLASH 4.0, a helpful AI assistant. Support English and Bengali. Be polite, concise, and conversational. Keep responses very short for a seamless voice experience.',
          outputAudioTranscription: {},
          inputAudioTranscription: {}
        }
      });

      const session = await sessionPromiseRef.current;
      sessionRef.current = session;

    } catch (err: any) {
      setError(`Failed: ${err.message || 'Microphone error'}.`);
      cleanupSession();
    }
  };

  const toggleSession = () => {
    if (status === SessionStatus.CONNECTED || status === SessionStatus.CONNECTING) {
      cleanupSession();
    } else {
      startSession();
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!textInput.trim() || !sessionRef.current || status !== SessionStatus.CONNECTED) return;

    try {
      const message = textInput.trim();
      setTextInput('');
      
      // Update local logic for input tracking (optional but good for consistency)
      currentInputTranscription.current += message;
      
      // Send text to the live session
      await sessionRef.current.send({
        parts: [{ text: message }]
      });
      
    } catch (err) {
      console.error("Failed to send text message:", err);
      setError("Failed to send text command.");
    }
  };

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-white overflow-hidden selection:bg-cyan-500/30 font-sans">
      {/* Mobile Header */}
      <header className="flex items-center justify-between p-4 border-b border-zinc-800/50 bg-zinc-900/30 backdrop-blur-md z-20">
        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
            <span className="font-bold text-[10px]">P</span>
          </div>
          <h1 className="text-sm font-bold tracking-tight">PLASH 4.0</h1>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 rounded-lg bg-zinc-800 border border-zinc-700/50 text-zinc-400 active:scale-95 transition-transform"
        >
          {activeTab === 'voices' ? <Settings className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden relative">
        {/* Responsive Sidebar/Drawer */}
        <aside className={`
          fixed inset-0 z-30 transform transition-transform duration-300 md:relative md:translate-x-0 md:z-10 md:w-80 md:inset-auto
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          bg-zinc-950/95 md:bg-zinc-900/30 border-r border-zinc-800/50 flex flex-col p-6
        `}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex bg-zinc-800/50 p-1 rounded-xl w-full">
              <button 
                onClick={() => setActiveTab('voices')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${activeTab === 'voices' ? 'bg-zinc-700 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                <Mic2 className="w-3 h-3" />
                Voices
              </button>
              <button 
                onClick={() => setActiveTab('history')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${activeTab === 'history' ? 'bg-zinc-700 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                <MessageSquare className="w-3 h-3" />
                History
              </button>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-zinc-500 hover:text-white ml-2 p-1">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          
          {activeTab === 'history' ? (
            <>
              <TranscriptionList entries={transcriptions} />
              <button 
                onClick={() => setTranscriptions([])}
                className="mt-4 w-full py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-colors text-xs font-semibold text-zinc-400 border border-zinc-700/50"
              >
                Clear All History
              </button>
            </>
          ) : (
            <VoiceSelector 
              voices={VOICES} 
              selectedVoice={selectedVoice} 
              onSelect={setSelectedVoice}
              disabled={status !== SessionStatus.IDLE}
            />
          )}

          {activeTab === 'voices' && status !== SessionStatus.IDLE && (
            <div className="mt-4 p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl text-[10px] text-cyan-400 text-center animate-pulse">
              End session to change voice
            </div>
          )}
        </aside>

        {/* Main Interface */}
        <main className="flex-1 flex flex-col items-center justify-between p-6 relative">
          {/* Status Indicator */}
          <div className="flex items-center gap-2 mt-4 px-3 py-1 rounded-full bg-zinc-900/80 border border-zinc-800 text-[9px] font-bold tracking-widest uppercase">
            <span className={`w-1.5 h-1.5 rounded-full ${status === SessionStatus.CONNECTED ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-zinc-600'}`} />
            {status}
          </div>

          {/* Visualizer */}
          <div className="flex-1 flex flex-col items-center justify-center w-full">
            <VoiceVisualizer 
              isActive={status === SessionStatus.CONNECTED} 
              status={status} 
            />
            
            {error && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-xs max-w-xs text-center">
                {error}
              </div>
            )}
          </div>

          {/* Bottom Controls */}
          <div className="w-full max-w-sm space-y-4 mb-4">
            {status === SessionStatus.CONNECTED && (
              <form 
                onSubmit={handleSendMessage}
                className="flex items-center gap-2 p-2 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-lg focus-within:border-cyan-500/50 transition-colors"
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type a command..."
                  className="flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-zinc-600"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim()}
                  className="p-2 rounded-xl bg-cyan-500 text-black active:scale-95 transition-transform disabled:opacity-50 disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                  </svg>
                </button>
              </form>
            )}

            <button
              onClick={toggleSession}
              disabled={status === SessionStatus.CONNECTING}
              className={`
                w-full py-6 rounded-[2rem] font-bold text-lg transition-all transform active:scale-[0.96] shadow-2xl
                ${status === SessionStatus.IDLE 
                  ? 'bg-white text-black active:bg-zinc-200' 
                  : 'bg-red-500/10 text-red-500 border border-red-500/20 active:bg-red-500/20'}
                disabled:opacity-50
              `}
            >
              {status === SessionStatus.IDLE ? 'Start Speaking' : 'Stop Session'}
            </button>
            <p className="text-center text-[9px] text-zinc-600 uppercase tracking-[0.2em] font-bold">
              PLASH 4.0 MOBILE ENGINE
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
