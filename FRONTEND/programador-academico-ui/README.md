# Sistema Web de Programación Académica - Frontend

## ¿Para qué es este repositorio?
Este repositorio contiene el frontend del sistema de programación académica.  
Permite interactuar con el backend para gestionar docentes, asignaturas y horarios de forma visual.

## Tecnologías usadas
- React  
- TypeScript  

## ¿Cómo ejecutar el proyecto?

### Requisitos
- Node.js  
- npm  

### Pasos
1. Clonar el repositorio  
2. Entrar a la carpeta del frontend:

cd app

3. Instalar dependencias (si es necesario):

npm install

4. Ejecutar el proyecto:

npm run dev

5. El frontend quedará corriendo en entorno local

## Configuración importante
El frontend depende del backend en ejecución.  
Antes de iniciar, debes configurar la URL del backend en el siguiente archivo:

app/src/infrastructure/api.ts

Ahí debes reemplazar `localhost` por la dirección donde esté corriendo tu backend.

## Notas importantes
Actualmente, el sistema funciona de manera local.  
Para un despliegue completo, es necesario desplegar también el backend en la nube.

## Funcionalidades principales
- Interfaz para gestión de docentes  
- Gestión de asignaturas  
- Visualización y creación de horarios  

## Autores
- Sebastian Andrade - Keiler García - Julian Gutierrez