
import React from 'react';
import { Voice } from '../types';
import { User, UserCheck, Star } from 'lucide-react';

interface VoiceSelectorProps {
  voices: Voice[];
  selectedVoice: Voice;
  onSelect: (voice: Voice) => void;
  disabled?: boolean;
}

const VoiceSelector: React.FC<VoiceSelectorProps> = ({ voices, selectedVoice, onSelect, disabled }) => {
  const girls = voices.filter(v => v.gender === 'female');
  const boys = voices.filter(v => v.gender === 'male');

  const VoiceGrid = ({ title, voiceList, icon: Icon }: { title: string, voiceList: Voice[], icon: any }) => (
    <div className="space-y-3 mb-6 last:mb-0">
      <div className="flex items-center gap-2 px-2">
        <Icon className="w-3 h-3 text-zinc-500" />
        <h4 className="text-[10px] uppercase tracking-[0.15em] font-bold text-zinc-500">{title}</h4>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {voiceList.map((voice) => {
          const isSelected = selectedVoice.name === voice.name;
          return (
            <button
              key={voice.name}
              disabled={disabled}
              onClick={() => onSelect(voice)}
              className={`
                flex items-center gap-3 p-3 rounded-xl border transition-all text-left group
                ${isSelected 
                  ? 'bg-cyan-500/10 border-cyan-500/40 text-white shadow-[0_0_20px_rgba(6,182,212,0.1)]' 
                  : 'bg-zinc-900/50 border-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:border-zinc-700'}
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              <div className={`
                w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold transition-transform group-hover:scale-105
                ${isSelected ? 'bg-cyan-500 text-black shadow-[0_0_15px_rgba(6,182,212,0.3)]' : 'bg-zinc-800 text-zinc-500'}
              `}>
                {voice.label.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold truncate ${isSelected ? 'text-white' : 'text-zinc-300'}`}>
                    {voice.label}
                  </span>
                  {isSelected && <Star className="w-3 h-3 text-cyan-400 fill-cyan-400 animate-pulse" />}
                </div>
                <p className="text-[10px] text-zinc-500 truncate mt-0.5">{voice.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
      <VoiceGrid title="Girls Voices" voiceList={girls} icon={User} />
      <VoiceGrid title="Boys Voices" voiceList={boys} icon={UserCheck} />
    </div>
  );
};

export default VoiceSelector;
