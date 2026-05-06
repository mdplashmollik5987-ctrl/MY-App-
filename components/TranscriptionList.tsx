
import React, { useEffect, useRef } from 'react';
import { TranscriptionEntry } from '../types';

interface TranscriptionListProps {
  entries: TranscriptionEntry[];
}

const TranscriptionList: React.FC<TranscriptionListProps> = ({ entries }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-600 text-xs italic text-center px-4">
        No messages yet. Start a session to see transcriptions here.
      </div>
    );
  }

  return (
    <div 
      ref={scrollRef}
      className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar"
    >
      {entries.map((entry) => (
        <div 
          key={entry.id}
          className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`
            max-w-[90%] md:max-w-[80%] px-4 py-3 rounded-2xl text-sm transition-all animate-in fade-in slide-in-from-bottom-2
            ${entry.role === 'user' 
              ? 'bg-zinc-800 text-zinc-200 border border-zinc-700 shadow-sm' 
              : 'bg-blue-600/10 text-blue-50 border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.05)]'}
          `}>
            <div className="text-[9px] uppercase tracking-wider mb-1.5 opacity-50 font-black">
              {entry.role === 'user' ? 'YOU' : 'PLASH 4.0'}
            </div>
            <p className="leading-relaxed text-[13px] md:text-sm">{entry.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TranscriptionList;
