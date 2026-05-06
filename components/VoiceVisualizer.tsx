
import React from 'react';

interface VoiceVisualizerProps {
  isActive: boolean;
  status: string;
}

const VoiceVisualizer: React.FC<VoiceVisualizerProps> = ({ isActive, status }) => {
  return (
    <div className="flex flex-col items-center justify-center space-y-6 md:space-y-8 py-8 md:py-12 w-full">
      <div className="relative flex items-center justify-center">
        {/* Animated Rings - Scaled for mobile */}
        {isActive && (
          <>
            <div className="absolute w-48 h-48 md:w-64 md:h-64 rounded-full border-2 border-cyan-500/30 animate-ping" />
            <div className="absolute w-32 h-32 md:w-48 md:h-48 rounded-full border-2 border-purple-500/40 animate-[ping_2s_linear_infinite]" />
            <div className="absolute w-56 h-56 md:w-80 md:h-80 rounded-full border-2 border-blue-500/20 animate-[ping_3s_linear_infinite]" />
          </>
        )}

        {/* Central Orb - Scaled for mobile */}
        <div className={`
          relative w-32 h-32 md:w-40 md:h-40 rounded-full flex items-center justify-center transition-all duration-700
          ${isActive 
            ? 'bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 shadow-[0_0_40px_rgba(6,182,212,0.4)] scale-110' 
            : 'bg-zinc-800 border-2 border-zinc-700'}
        `}>
          <div className={`
            w-24 h-24 md:w-32 md:h-32 rounded-full flex items-center justify-center overflow-hidden
            ${isActive ? 'bg-black/20 backdrop-blur-sm' : 'bg-transparent'}
          `}>
             <svg 
              viewBox="0 0 24 24" 
              className={`w-12 h-12 md:w-16 md:h-16 transition-colors duration-500 ${isActive ? 'text-white' : 'text-zinc-500'}`}
              fill="currentColor"
            >
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
              <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            </svg>
          </div>
        </div>
      </div>

      <div className="text-center px-6">
        <h2 className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400">
          {isActive ? 'Listening & Speaking' : 'Ready to Talk'}
        </h2>
        <p className="text-zinc-400 mt-2 text-sm md:text-base font-medium tracking-wide">
          {status === 'CONNECTING' ? 'Connecting...' : 
           status === 'CONNECTED' ? 'Go ahead, I am listening' : 
           'Tap below to start PLASH 4.0'}
        </p>
      </div>
    </div>
  );
};

export default VoiceVisualizer;
