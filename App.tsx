import React, { useState, useEffect } from 'react';
import Game from './Game';
import { Bot, Skull, Play, Info, Users, Clock, Wifi, Download } from 'lucide-react';
import { MultiplayerConfig } from './types';

const App: React.FC = () => {
  const [inGame, setInGame] = useState(false);
  const [botCount, setBotCount] = useState(2);
  const [waveDuration, setWaveDuration] = useState(60);
  
  // Multiplayer State
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [isHost, setIsHost] = useState(true);
  const [roomId, setRoomId] = useState("");
  const [inputRoomId, setInputRoomId] = useState("");
  
  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleStartGame = () => {
    if (isMultiplayer && !isHost && !inputRoomId) {
      alert("Por favor, digite o ID da sala para entrar.");
      return;
    }
    
    // Generate Room ID if Host
    if (isMultiplayer && isHost && !roomId) {
        const generated = Math.random().toString(36).substring(2, 7).toUpperCase();
        setRoomId(generated);
    } else if (isMultiplayer && !isHost) {
        setRoomId(inputRoomId);
    }

    setInGame(true);
  };

  if (inGame) {
    const mpConfig: MultiplayerConfig = {
        isMultiplayer,
        isHost,
        roomId: isMultiplayer ? (isHost ? (roomId || Math.random().toString(36).substring(2, 7).toUpperCase()) : inputRoomId) : ""
    };

    return <Game 
      botCount={botCount} 
      waveDuration={waveDuration}
      multiplayerConfig={mpConfig}
      onExit={() => {
          setInGame(false);
          setIsMultiplayer(false);
          setRoomId("");
      }} 
    />;
  }

  return (
    <div className="min-h-screen bg-neutral-900 text-white flex flex-col items-center justify-center p-4 bg-[url('https://picsum.photos/1000/1000?grayscale&blur=2')] bg-cover bg-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      
      <div className="relative z-10 max-w-md w-full bg-neutral-800/90 p-8 rounded-2xl shadow-2xl border border-neutral-700 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-center mb-6">
          <Skull className="w-16 h-16 text-red-500 animate-pulse" />
        </div>
        
        <h1 className="text-4xl font-bold text-center mb-2 text-red-500 font-mono tracking-tighter">
          ÚLTIMA RESISTÊNCIA
        </h1>
        <p className="text-center text-gray-400 mb-6 font-mono">
          SOBREVIVA ATÉ O DIA 100
        </p>

        {/* --- GAME MODES TAB --- */}
        <div className="flex bg-neutral-900 rounded-lg p-1 mb-6">
            <button 
                className={`flex-1 py-2 rounded-md font-bold transition-all ${!isMultiplayer ? 'bg-red-600 text-white shadow-lg' : 'text-gray-400'}`}
                onClick={() => setIsMultiplayer(false)}
            >
                Solo
            </button>
            <button 
                className={`flex-1 py-2 rounded-md font-bold transition-all flex items-center justify-center gap-2 ${isMultiplayer ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400'}`}
                onClick={() => setIsMultiplayer(true)}
            >
                <Users className="w-4 h-4" /> Multijogador
            </button>
        </div>

        <div className="space-y-6">
          
          {/* MULTIPLAYER SETTINGS */}
          {isMultiplayer && (
             <div className="bg-blue-900/30 p-4 rounded-xl border border-blue-700/50 space-y-4">
                 <div className="flex gap-2">
                     <button 
                        onClick={() => setIsHost(true)}
                        className={`flex-1 p-2 rounded border ${isHost ? 'bg-blue-600 border-blue-400' : 'bg-neutral-800 border-neutral-600'}`}
                     >
                        Criar Sala (Host)
                     </button>
                     <button 
                        onClick={() => setIsHost(false)}
                        className={`flex-1 p-2 rounded border ${!isHost ? 'bg-blue-600 border-blue-400' : 'bg-neutral-800 border-neutral-600'}`}
                     >
                        Entrar (Cliente)
                     </button>
                 </div>
                 
                 {!isHost && (
                     <div>
                         <label className="text-xs text-blue-300 block mb-1">ID da Sala do Host:</label>
                         <input 
                            type="text" 
                            className="w-full bg-black/50 border border-blue-500 rounded p-2 text-center font-mono uppercase tracking-widest"
                            placeholder="DIGITE O ID"
                            value={inputRoomId}
                            onChange={(e) => setInputRoomId(e.target.value.toUpperCase())}
                         />
                     </div>
                 )}
                 {isHost && (
                     <p className="text-xs text-blue-300 text-center">
                         Você gerará um ID de sala ao iniciar. Compartilhe com seus amigos (Max 4 jogadores).
                     </p>
                 )}
             </div>
          )}

          {/* BOT SETTINGS - ONLY SHOW FOR SOLO OR HOST */}
          {(!isMultiplayer || isHost) && (
            <div className="bg-neutral-900/50 p-4 rounded-xl border border-neutral-700">
              <label className="flex items-center justify-between text-lg font-medium mb-4">
                <span className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-400" />
                  Bots Aliados
                </span>
                <span className="text-blue-400 font-bold text-xl">{botCount}</span>
              </label>
              <input
                type="range"
                min="0"
                max="10"
                value={botCount}
                onChange={(e) => setBotCount(parseInt(e.target.value))}
                className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
              <p className="text-xs text-gray-500 mt-2 text-center">
                Mais bots = Mais zumbis (+5 por bot)
              </p>
            </div>
          )}

          {/* WAVE DURATION SETTING */}
          {(!isMultiplayer || isHost) && ( 
              <div className="bg-neutral-900/50 p-4 rounded-xl border border-neutral-700">
                <label className="flex items-center justify-between text-lg font-medium mb-4">
                  <span className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-yellow-400" />
                    Tempo da Horda
                  </span>
                  <span className="text-yellow-400 font-bold text-xl">{waveDuration}s</span>
                </label>
                <input
                  type="range"
                  min="20"
                  max="120"
                  step="10"
                  value={waveDuration}
                  onChange={(e) => setWaveDuration(parseInt(e.target.value))}
                  className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-yellow-500"
                />
              </div>
          )}

          <button
            onClick={handleStartGame}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-3 transition-all transform hover:scale-105 active:scale-95 shadow-lg shadow-red-900/20"
          >
            <Play className="w-6 h-6 fill-current" />
            {isMultiplayer ? (isHost ? 'CRIAR SALA' : 'CONECTAR') : 'INICIAR JOGO'}
          </button>

          {/* PWA INSTALL BUTTON */}
          {deferredPrompt && (
            <button
              onClick={handleInstallClick}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-3 transition-all transform hover:scale-105 active:scale-95 shadow-lg animate-pulse"
            >
              <Download className="w-5 h-5" />
              BAIXAR JOGO (INSTALAR APP)
            </button>
          )}

          <div className="text-xs text-gray-500 text-center space-y-1">
            <p className="flex items-center justify-center gap-1">
              <Info className="w-3 h-3" />
              Dia 100: CHEFÃO FINAL
            </p>
            {isMultiplayer && <p className="text-blue-400">Multijogador usa conexão P2P (requer internet boa)</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;