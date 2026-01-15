import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audio';
import { ConnectionState, Message } from '../types';

export const useLiveGemini = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [volume, setVolume] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Refs for audio and session management
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputNodeRef = useRef<GainNode | null>(null);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const currentInputTransRef = useRef<string>('');
  const currentOutputTransRef = useRef<string>('');

  const disconnect = useCallback(async () => {
    if (connectionState === 'disconnected') return;
    
    // Cleanup audio contexts
    if (inputAudioContextRef.current) {
      await inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      await outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    // Stop all playing audio
    audioSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    audioSourcesRef.current.clear();

    // Close session if possible (wrapper doesn't expose clean close yet in all versions, 
    // but we reset the promise ref)
    if (sessionPromiseRef.current) {
      // session.close() if available in specific version, otherwise we just drop references
      sessionPromiseRef.current.then(session => {
         if(session && typeof session.close === 'function') {
            session.close(); 
         }
      }).catch(() => {});
      sessionPromiseRef.current = null;
    }

    setConnectionState('disconnected');
    setVolume(0);
    // Note: We don't clear messages so user can see history
  }, [connectionState]);

  const connect = useCallback(async () => {
    if (connectionState === 'connected' || connectionState === 'connecting') return;
    
    setConnectionState('connecting');
    setError(null);

    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) throw new Error("API_KEY not found in environment");

      const ai = new GoogleGenAI({ apiKey });
      
      // Initialize Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      outputNodeRef.current = outputAudioContextRef.current.createGain();
      outputNodeRef.current.connect(outputAudioContextRef.current.destination);

      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Config
      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          inputAudioTranscription: {}, // Enable input transcription
          outputAudioTranscription: {}, // Enable output transcription
          systemInstruction: "You are a helpful, witty, and concise AI assistant. You answer questions and engage in conversation naturally.",
        },
      };

      // Connect to Live API
      sessionPromiseRef.current = ai.live.connect({
        model: config.model,
        config: config.config,
        callbacks: {
          onopen: () => {
            setConnectionState('connected');
            
            // Setup Input Processing
            if (!inputAudioContextRef.current) return;
            
            inputSourceRef.current = inputAudioContextRef.current.createMediaStreamSource(stream);
            processorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            processorRef.current.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              
              // Calculate volume for visualizer
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) {
                sum += inputData[i] * inputData[i];
              }
              const rms = Math.sqrt(sum / inputData.length);
              setVolume(Math.min(1, rms * 5)); // Boost visual scale

              // Create PCM blob and send
              const pcmBlob = createBlob(inputData);
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };

            inputSourceRef.current.connect(processorRef.current);
            processorRef.current.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current && outputNodeRef.current) {
              const ctx = outputAudioContextRef.current;
              
              // Ensure gapless playback
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(
                decode(base64Audio),
                ctx,
                24000,
                1
              );
              
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNodeRef.current);
              
              source.addEventListener('ended', () => {
                audioSourcesRef.current.delete(source);
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
            }

            // Handle Interruptions
            if (msg.serverContent?.interrupted) {
              audioSourcesRef.current.forEach(source => source.stop());
              audioSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              currentOutputTransRef.current = ''; // Clear partial output
            }

            // Handle Transcriptions
            const outTrans = msg.serverContent?.outputTranscription?.text;
            const inTrans = msg.serverContent?.inputTranscription?.text;

            if (outTrans) {
              currentOutputTransRef.current += outTrans;
              // Optimistically update the last model message or add new one
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last && last.role === 'model' && !last.isFinal) {
                    return [...prev.slice(0, -1), { ...last, text: currentOutputTransRef.current }];
                }
                return [...prev, { id: Date.now().toString(), role: 'model', text: currentOutputTransRef.current, timestamp: new Date(), isFinal: false }];
              });
            }

            if (inTrans) {
               currentInputTransRef.current += inTrans;
               // Optimistically update the last user message or add new one
               setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last && last.role === 'user' && !last.isFinal) {
                    return [...prev.slice(0, -1), { ...last, text: currentInputTransRef.current }];
                }
                return [...prev, { id: Date.now().toString(), role: 'user', text: currentInputTransRef.current, timestamp: new Date(), isFinal: false }];
               });
            }

            // Turn Complete - Finalize messages
            if (msg.serverContent?.turnComplete) {
                setMessages(prev => {
                    // Finalize the last pending messages
                    return prev.map((m, idx) => {
                        if (idx === prev.length - 1 || idx === prev.length - 2) {
                             return { ...m, isFinal: true };
                        }
                        return m;
                    });
                });
                currentInputTransRef.current = '';
                currentOutputTransRef.current = '';
            }
          },
          onclose: () => {
            setConnectionState('disconnected');
          },
          onerror: (err) => {
            console.error(err);
            setError("Connection error. Please try again.");
            setConnectionState('error');
          }
        }
      });

    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to connect");
      setConnectionState('error');
    }
  }, [connectionState]);

  return {
    connect,
    disconnect,
    connectionState,
    volume,
    messages,
    error
  };
};