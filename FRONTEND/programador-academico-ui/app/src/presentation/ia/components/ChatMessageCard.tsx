import React from 'react';
import { ChatMessage } from '../../../core/entities/ia.entity';
import { Sparkles, Clock } from 'lucide-react';

interface ChatMessageCardProps {
  message: ChatMessage;
}

export const ChatMessageCard: React.FC<ChatMessageCardProps> = ({ message }) => {
  const isUser = message.role === 'user';

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className={`flex w-full flex-col gap-[5px] p-[10px] rounded-[8px] max-w-[741px] ${isUser ? 'bg-[#B70000] ml-auto' : 'bg-[#E5E7EB] mr-auto'}`}>
      
      {/* Header ONLY for Assistant */}
      {!isUser && (
        <div className="flex items-center gap-[5px] h-[28px]">
          <Sparkles size={18} className="text-[#B70000]" />
          <span className="font-inter font-medium text-[12px] leading-[15px] text-[#B70000] text-center">
            Asistente IA
          </span>
        </div>
      )}

      {/* Body */}
      <div className={`w-full font-inter font-medium text-[16px] leading-[19px] whitespace-pre-wrap ${isUser ? 'text-[#FFFFFF] text-right' : 'text-[#000000] text-left'}`}>
        {message.content}
      </div>

      {/* Footer (Time) */}
      <div className={`flex items-center gap-[5px] ${isUser ? 'justify-end' : 'justify-start'}`}>
        <Clock size={15} className={isUser ? 'text-[#E5E7EB]' : 'text-[#616161]'} />
        <span className={`font-inter font-normal text-[12px] leading-[15px] ${isUser ? 'text-[#E5E7EB]' : 'text-[#616161]'}`}>
          {formatTime(message.timestamp)}
        </span>
      </div>

    </div>
  );
};

