export interface IIaRepository {
  /**
   * Consulta al asistente IA estándar
   * @param prompt El mensaje del usuario
   * @param rol El rol del usuario (ej: 'Secretario academico')
   * @param userId El ID del usuario actual (vinculo_id)
   * @returns La respuesta de la IA (texto crudo)
   */
  consultar(prompt: string, rol: string, userId: number): Promise<string>;

  /**
   * Consulta al asistente IA especializado en G-Sheets y cruce de encuestas
   * @param prompt El mensaje/pregunta del usuario
   * @returns La respuesta de la IA (texto crudo)
   */
  chatAdmin(prompt: string): Promise<string>;
}
