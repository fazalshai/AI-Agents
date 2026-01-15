import React from 'react';

interface VisualizerProps {
  volume: number; // 0 to 1
  isActive: boolean;
}

export const Visualizer: React.FC<VisualizerProps> = ({ volume, isActive }) => {
  // Base size + dynamic expansion based on volume
  const scale = 1 + volume * 2; 
  
  return (
    <div className="relative flex items-center justify-center h-64 w-64">
        {/* Glow Effects */}
        <div 
            className={`absolute inset-0 rounded-full bg-blue-500 blur-3xl opacity-20 transition-all duration-100 ease-out`}
            style={{ transform: `scale(${isActive ? scale * 1.2 : 0.8})` }}
        />
        <div 
            className={`absolute inset-0 rounded-full bg-cyan-400 blur-2xl opacity-30 transition-all duration-75 ease-out`}
            style={{ transform: `scale(${isActive ? scale : 0.5})` }}
        />
        
        {/* Core Orb */}
        <div 
            className={`relative z-10 h-32 w-32 rounded-full bg-gradient-to-br from-blue-400 to-purple-600 shadow-lg shadow-blue-500/50 transition-all duration-100 ease-out border-2 border-white/10`}
            style={{ transform: `scale(${isActive ? Math.max(1, scale * 0.8) : 1})` }}
        >
            {/* Inner reflection */}
            <div className="absolute top-2 left-4 h-12 w-12 rounded-full bg-white opacity-20 blur-sm"></div>
        </div>

        {!isActive && (
            <div className="absolute z-20 text-white/50 text-sm font-medium tracking-widest uppercase">
                Ready
            </div>
        )}
    </div>
  );
};