import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Activity, WifiOff } from 'lucide-react';
import { useIaViewModel } from './useIaViewModel';
import { ChatMessageCard } from './components/ChatMessageCard';
import { SuggestionSidebar } from './components/SuggestionSidebar';

const IaPage: React.FC = () => {
  const { messages, isTyping, isOnline, sendMessage, clearChat } = useIaViewModel();
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = () => {
    if (inputValue.trim()) {
      sendMessage(inputValue, false); // Admin mode removed
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSelectHistoricalPrompt = (prompt: string) => {
    setInputValue(prompt);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#FFFFFF] p-6 lg:p-[40px] xl:max-w-[1391px] xl:mx-auto">
      
      {/* Page Header */}
      <div className="flex flex-col mb-6 w-full">
        <h1 className="font-inter font-extrabold text-[24px] leading-[29px] text-[#000000] mb-1">
          Asistente IA
        </h1>
        <p className="font-inter font-medium text-[16px] leading-[19px] text-[#616161]">
          Realiza preguntas sobre programacion, disponibilidades y conflictos usando lenguaje natural
        </p>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col lg:flex-row gap-[24px] h-[calc(100vh-200px)]">
        
        {/* Chat Area (Left Side) - Flex 1 to take remaining space */}
        <div className="flex flex-col flex-1 border border-[#E5E7EB] rounded-[8px] bg-white overflow-hidden max-h-full">
          
          {/* Internal Chat Header */}
          <div className="flex items-center justify-between px-[10px] py-[10px] bg-[#FFFFFF] border-b border-[#E5E7EB] rounded-t-lg h-[68px]">
            <div className="flex items-center gap-[10px]">
              <div className="w-[44px] h-[44px] bg-[rgba(183,0,0,0.2)] rounded-lg flex items-center justify-center text-[#B70000]">
                <Sparkles size={24} strokeWidth={2} />
              </div>
              <div className="flex flex-col">
                <span className="font-inter font-extrabold text-[16px] leading-[19px] text-[#000000]">
                  ProgramadorAcademico
                </span>
                <span className="font-inter font-medium text-[12px] leading-[15px] text-[#616161]">
                  Desarrollado con (IA)
                </span>
              </div>
            </div>
            
            <div className={`px-[10px] py-[2px] rounded-[16px] font-inter font-bold text-[12px] leading-[15px] text-center ${isOnline ? 'bg-[rgba(40,167,69,0.2)] text-[#28A745]' : 'bg-[rgba(220,53,69,0.2)] text-[#DC3545]'}`}>
              {isOnline ? 'Online' : 'Offline'}
            </div>
          </div>
          
          {/* Chat Messages Log */}
          <div className="flex-1 overflow-y-auto px-[10px] py-[10px] flex flex-col gap-[10px] bg-[#FFFFFF]">
            {messages.map(msg => (
              <ChatMessageCard key={msg.id} message={msg} />
            ))}
            
            {/* Thinking indicator */}
            {isTyping && (
              <div className="flex flex-col justify-center items-start p-[10px] gap-[5px] bg-[#E5E7EB] rounded-[8px] w-full max-w-[741px] mr-auto">
                <div className="flex items-center gap-[5px] h-[28px]">
                  <Sparkles size={18} className="text-[#B70000]" />
                  <span className="font-inter font-medium text-[12px] leading-[15px] text-[#B70000]">
                    Asistente IA
                  </span>
                </div>
                <div className="font-inter font-medium text-[16px] leading-[19px] text-[#000000] flex items-center">
                  Generando respuesta
                  <span className="flex ml-2 gap-1 translate-y-[2px]">
                    <span className="w-1.5 h-1.5 bg-[#000000] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="w-1.5 h-1.5 bg-[#000000] rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="w-1.5 h-1.5 bg-[#000000] rounded-full animate-bounce"></span>
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area (Frame 78) */}
          <div className="flex flex-row items-center p-[10px] gap-[10px] w-full h-[76px] border-t border-[#E5E7EB] rounded-b-[8px] flex-shrink-0 bg-[#FFFFFF]">
            {/* Field (Frame 77) */}
            <div className="flex flex-row items-center p-[16px_10px] gap-[10px] h-[51px] bg-[#E5E7EB] border border-[#9E9E9E] rounded-[8px] flex-1">
              <input
                type="text"
                placeholder="Realiza cualquier pregunta..."
                className="flex-1 bg-transparent border-none outline-none font-inter font-medium text-[16px] leading-[19px] text-[#616161] placeholder:text-[#616161]"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isTyping}
              />
            </div>
            {/* Send Button (Frame 79) */}
            <button 
              onClick={handleSend}
              disabled={isTyping || !inputValue.trim()}
              className="flex flex-row items-center justify-center p-[16px] gap-[10px] w-[56px] h-[56px] bg-[#B70000] rounded-[8px] text-[#FFFFFF] hover:bg-primario/90 disabled:opacity-50 transition-colors flex-shrink-0"
            >
              <Sparkles size={24} strokeWidth={2} />
            </button>
          </div>

        </div>

        {/* Suggestion Sidebar (Right Side) */}
        <div className="flex-shrink-0">
          <SuggestionSidebar 
            messages={messages} 
            onSelectHistoricalPrompt={handleSelectHistoricalPrompt} 
            onClearChat={clearChat}
          />
        </div>

      </div>

    </div>
  );
};

export default IaPage;
