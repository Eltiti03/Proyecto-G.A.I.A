import api from '../api/api';
import { IIaRepository } from '../../core/ports/ia.repository.port';

export const IaRepository: IIaRepository = {

  consultar: async (prompt: string, rol: string, userId: number): Promise<string> => {
    try {
      const response = await api.post('/ia/consultar', null, {
        params: {
          prompt_usuario: prompt,
          rol: rol,
          usuario_id: userId
        }
      });
      
      // Asumiremos que si devuelve un objeto tiene una propiedad o devolvemos JSON.stringify
      // Si devuelve un string crudo, retornamos data
      if (typeof response.data === 'string') {
        return response.data;
      } else if (response.data?.respuesta) {
        return response.data.respuesta;
      } else if (response.data?.mensaje) {
        return response.data.mensaje;
      } else {
        return JSON.stringify(response.data); // Fallback if structure is unknown
      }
    } catch (error: any) {
      console.error("Error en IaRepository.consultar", error);
      throw error;
    }
  },

  chatAdmin: async (prompt: string): Promise<string> => {
    try {
      const response = await api.post('/ia/chat-admin', null, {
        params: {
          pregunta: prompt
        }
      });
      
      if (typeof response.data === 'string') {
        return response.data;
      } else if (response.data?.respuesta) {
        return response.data.respuesta;
      } else if (response.data?.mensaje) {
        return response.data.mensaje;
      } else {
        return JSON.stringify(response.data);
      }
    } catch (error: any) {
      console.error("Error en IaRepository.chatAdmin", error);
      throw error;
    }
  }

};
