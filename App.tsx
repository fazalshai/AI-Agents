import React from 'react';
import { useLiveGemini } from './hooks/useLiveGemini';
import { Visualizer } from './components/Visualizer';
import { ChatHistory } from './components/ChatHistory';
import { Mic, MicOff, AlertCircle } from 'lucide-react';

const App: React.FC = () => {
  const { connect, disconnect, connectionState, volume, messages, error } = useLiveGemini();

  const isConnected = connectionState === 'connected';
  const isConnecting = connectionState === 'connecting';

  const handleToggle = () => {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center overflow-hidden selection:bg-blue-500/30">
      
      {/* Header */}
      <header className="w-full max-w-2xl mx-auto p-6 flex items-center justify-between border-b border-zinc-800/50">
        <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
            <h1 className="font-semibold text-lg tracking-tight">Gemini Live Voice</h1>
        </div>
        <div className="text-xs font-mono text-zinc-500 bg-zinc-900 px-2 py-1 rounded">
            gemini-2.5-flash-native
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-2xl flex flex-col relative">
        
        {/* Error Banner */}
        {error && (
            <div className="absolute top-4 left-4 right-4 bg-red-500/10 border border-red-500/20 text-red-200 px-4 py-3 rounded-lg flex items-center gap-2 text-sm z-50 backdrop-blur-md">
                <AlertCircle size={16} />
                <span>{error}</span>
            </div>
        )}

        {/* Visualizer Container - Sticky Top or floating */}
        <div className="flex-none flex justify-center py-8 min-h-[300px]">
             <Visualizer volume={volume} isActive={isConnected} />
        </div>

        {/* Chat Log */}
        <div className="flex-1 flex flex-col bg-zinc-900/50 border-t border-zinc-800/50 rounded-t-3xl backdrop-blur-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-zinc-900/50 to-transparent z-10 pointer-events-none"></div>
            <ChatHistory messages={messages} />
            
            {/* Control Bar - Floating at bottom */}
            <div className="p-6 flex justify-center pb-8 bg-gradient-to-t from-zinc-950 via-zinc-950/90 to-transparent">
                <button
                    onClick={handleToggle}
                    disabled={isConnecting}
                    className={`
                        relative group flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 shadow-xl
                        ${isConnected 
                            ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/50' 
                            : 'bg-white text-black hover:scale-105 border border-transparent'
                        }
                        ${isConnecting ? 'opacity-50 cursor-not-allowed' : ''}
                    `}
                >
                    {isConnecting ? (
                        <div className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                    ) : isConnected ? (
                        <MicOff size={24} />
                    ) : (
                        <Mic size={24} />
                    )}
                    
                    {/* Ring animation when inactive to encourage click */}
                    {!isConnected && !isConnecting && (
                        <span className="absolute inset-0 rounded-full border border-white/30 animate-ping opacity-20"></span>
                    )}
                </button>
            </div>
        </div>
      </main>

    </div>
  );
};

export default App;