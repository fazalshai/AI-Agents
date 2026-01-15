import React, { useEffect, useRef } from 'react';
import { Message } from '../types';

interface ChatHistoryProps {
  messages: Message[];
}

export const ChatHistory: React.FC<ChatHistoryProps> = ({ messages }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (messages.length === 0) {
    return (
        <div className="flex-1 flex items-center justify-center text-zinc-500 text-sm italic">
            Start the conversation by clicking the microphone button...
        </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 scrollbar-hide">
      {messages.map((msg, index) => (
        <div 
            key={index} 
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
        >
            <div 
                className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm leading-relaxed
                ${msg.role === 'user' 
                    ? 'bg-zinc-800 text-zinc-100 rounded-br-none' 
                    : 'bg-blue-600/20 text-blue-100 border border-blue-500/20 rounded-bl-none'
                }
                ${!msg.isFinal ? 'opacity-70 animate-pulse' : 'opacity-100'}
                `}
            >
                {msg.text}
            </div>
            <span className="text-[10px] text-zinc-500 mt-1 px-1">
                {msg.role === 'user' ? 'You' : 'Gemini'}
            </span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
};