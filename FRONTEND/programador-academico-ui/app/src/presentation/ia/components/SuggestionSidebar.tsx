import React from 'react';
import { Lightbulb, Building2, Users, Calendar, AlertCircle, MessageCircle } from 'lucide-react';
import { ChatMessage } from '../../../core/entities/ia.entity';

interface SuggestionSidebarProps {
  messages: ChatMessage[];
  onSelectHistoricalPrompt: (prompt: string) => void;
  onClearChat: () => void;
}

export const SuggestionSidebar: React.FC<SuggestionSidebarProps> = ({ messages, onSelectHistoricalPrompt, onClearChat }) => {
  const userMessages = messages.filter(m => m.role === 'user').reverse();
  
  const defaultPrompts = [
    { text: '¿Qué profesores están disponibles los martes después de las 6:00 p. m.?', icon: Building2 },
    { text: '¿Cuál es la carga de trabajo actual del profesor...?', icon: Users },
  ];

  return (
    <div className="flex flex-col items-center p-[16px_10px] gap-[20px] w-full xl:w-[331px] h-fit">
      
      {/* Prompts Sugeridos */}
      <div className="flex flex-col items-center gap-[10px] w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-[8px] p-[16px_10px]">
        <div className="flex items-center gap-[10px] mb-2 w-full justify-center">
          <Lightbulb className="text-[#FFC107]" size={24} />
          <h3 className="font-inter font-extrabold text-[16px] leading-[19px] text-[#000000]">
            Prompts sugeridos
          </h3>
        </div>

        <div className="flex flex-col w-full gap-[10px]">
          {defaultPrompts.map((item, idx) => (
            <div 
              key={`sug-${idx}`}
              onClick={() => onSelectHistoricalPrompt(item.text)}
              className="flex flex-row justify-center items-center p-[10px] gap-[10px] w-full border border-[#E5E7EB] rounded-[8px] cursor-pointer hover:border-[#B70000] hover:bg-[#B70000]/5 transition-colors group"
            >
              <item.icon className="text-[#B70000] group-hover:scale-110 transition-transform flex-shrink-0" size={24} />
              <p className="flex-1 font-inter font-medium text-[16px] leading-[19px] text-[#616161] group-hover:text-[#B70000]">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Historial de Consultas */}
      {userMessages.length > 0 && (
        <div className="flex flex-col items-center gap-[10px] w-full bg-[#FFFFFF] border border-[#E5E7EB] rounded-[8px] p-[16px_10px]">
          <div className="flex items-center gap-[10px] mb-2 w-full justify-center">
            <MessageCircle className="text-[#B70000]" size={24} />
            <h3 className="font-inter font-extrabold text-[16px] leading-[19px] text-[#000000]">
              Tus consultas
            </h3>
          </div>

          <div className="flex flex-col w-full gap-[10px] max-h-[300px] overflow-y-auto no-scrollbar">
            {userMessages.map((m, idx) => (
              <div 
                key={`hist-${idx}`}
                onClick={() => onSelectHistoricalPrompt(m.content)}
                className="flex flex-row justify-center items-center p-[10px] gap-[10px] w-full border border-[#E5E7EB] rounded-[8px] cursor-pointer hover:border-[#000000] hover:bg-gris10 transition-colors group"
              >
                <AlertCircle className="text-[#616161] group-hover:text-[#000000] transition-colors flex-shrink-0" size={20} />
                <p className="flex-1 font-inter font-medium text-[14px] leading-[17px] text-[#616161] group-hover:text-[#000000] line-clamp-2">
                  {m.content}
                </p>
              </div>
            ))}
          </div>

          <button 
            onClick={onClearChat}
            className="mt-2 w-full flex items-center justify-center p-[10px] rounded-[8px] bg-[#E5E7EB] text-[#B70000] font-inter font-bold text-[14px] hover:bg-[#B70000] hover:text-[#FFFFFF] transition-colors"
          >
            Limpiar Historial
          </button>
        </div>
      )}

    </div>
  );
};
