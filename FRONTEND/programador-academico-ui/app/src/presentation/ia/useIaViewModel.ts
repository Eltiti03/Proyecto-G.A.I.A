import { useState, useEffect } from 'react';
import { ChatMessage } from '../../core/entities/ia.entity';
import { IaRepository } from '../../infrastructure/repositories/ia.repository';
import { useAuth } from '../../shared/contexts/AuthContext';

export const useIaViewModel = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Load from local storage on mount
  useEffect(() => {
    const userId = user?.vinculo_id || user?.username || 'invitado';
    const key = `ia_chat_${userId}`;
    const stored = localStorage.getItem(key);
    
    if (stored) {
      try {
        setMessages(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse chat history");
        initializeChat();
      }
    } else {
      initializeChat();
    }
  }, [user]);

  // Save to local storage whenever messages change
  useEffect(() => {
    if (messages.length === 0) return;
    const userId = user?.vinculo_id || user?.username || 'invitado';
    const key = `ia_chat_${userId}`;
    localStorage.setItem(key, JSON.stringify(messages));
  }, [messages, user]);

  const initializeChat = () => {
    const welcomeMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'assistant',
      content: '¡Hola! Soy tu asistente de Inteligencia Artificial para el Programador Académico. Puedo ayudarte con consultas avanzadas como:\n\n• Horarios de profesores.\n• Choques de programación.\n• Disponibilidad y uso de salones.\n\n¿En qué puedo ayudarte hoy?',
      timestamp: new Date().toISOString()
    };
    setMessages([welcomeMessage]);
  };

  const clearChat = () => {
    const userId = user?.vinculo_id || user?.username || 'invitado';
    const key = `ia_chat_${userId}`;
    localStorage.removeItem(key);
    initializeChat();
  };

  const checkConnectivity = async () => {
    // Basic ping, but usually we'll just set online status on successful/failed messages
  };

  const sendMessage = async (content: string, isAdminMode: boolean = false) => {
    if (!content.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString() + "-user",
      role: 'user',
      content: content.trim(),
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    try {
      let aiResponseText = "";
      
      if (isAdminMode) {
         // Chat especial que lee de sheets
         aiResponseText = await IaRepository.chatAdmin(userMessage.content);
      } else {
         // Chat normal que lee de DB
         const userId = user?.vinculo_id || 0; 
         const rolId = user?.rol || 'Administrador';
         aiResponseText = await IaRepository.consultar(userMessage.content, rolId, userId);
      }

      const aiMessage: ChatMessage = {
        id: Date.now().toString() + "-bot",
        role: 'assistant',
        content: aiResponseText || "No obtuve una respuesta clara. Intenta reformular tu pregunta.",
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);
      setIsOnline(true);
    } catch (err) {
      console.error(err);
      setIsOnline(false);
      
      const errorMessage: ChatMessage = {
        id: Date.now().toString() + "-err",
        role: 'assistant',
        content: "Ha ocurrido un error al conectar con el motor de IA. Por favor, verifica tu conexión o inténtalo más tarde.",
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  return {
    messages,
    isTyping,
    isOnline,
    sendMessage,
    clearChat
  };
};
