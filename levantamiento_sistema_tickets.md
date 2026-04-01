# 📋 Levantamiento Funcional --- Sistema de Tickets Departamento Imagen

## 1. 📌 Descripción General

El sistema de tickets tiene como objetivo organizar y controlar las
solicitudes realizadas al **Departamento de Sistemas de Imagen** dentro
del hospital.

Actualmente, los departamentos de:

-   Auditoría
-   Validación de Seguros

realizan solicitudes mediante llamadas telefónicas y correos
electrónicos para:

-   Verificar si un estudio fue realizado
-   Confirmar existencia de reportes
-   Solicitar anulaciones de facturas
-   Validar información administrativa

El sistema permitirá centralizar estas solicitudes mediante tickets
trazables.

------------------------------------------------------------------------

## 2. 🎯 Objetivos del Sistema

-   Eliminar dependencia de llamadas telefónicas.
-   Centralizar solicitudes en una sola plataforma.
-   Mantener historial completo de acciones.
-   Mejorar tiempos de respuesta.
-   Controlar responsabilidades.
-   Generar trazabilidad operativa.

------------------------------------------------------------------------

## 3. 🏗 Arquitectura Tecnológica

  Componente        Tecnología
  ----------------- ------------------------------------
  Backend           Go (Golang)
  Frontend          React (Web)
  Tipo de sistema   Aplicación Web
  Autenticación     Usuario y contraseña institucional

------------------------------------------------------------------------

## 4. 👥 Roles del Sistema

### 4.1 Administrador

Responsabilidades:

-   Crear usuarios.
-   Asignar departamentos.
-   Reasignar tickets.
-   Administración general del sistema.

### 4.2 Usuario Solicitante

(Ej: Auditoría, Seguros)

Puede:

-   Crear tickets.
-   Ver únicamente sus tickets.
-   Responder dentro del ticket.
-   Adjuntar archivos.

### 4.3 Usuario Departamento Imagen

Puede:

-   Ver tickets asignados al departamento.
-   Responder tickets.
-   Finalizar tickets.
-   Gestionar solicitudes técnicas.

------------------------------------------------------------------------

## 5. 🎫 Flujo Operativo del Ticket

Usuario crea ticket\
↓\
Sistema asigna responsable automáticamente\
↓\
Conversación tipo chat\
↓\
Departamento Imagen resuelve\
↓\
Ticket finalizado\
↓\
Ticket cerrado permanentemente

------------------------------------------------------------------------

## 6. 📥 Creación de Ticket

### Campos obligatorios

-   Tipo de solicitud
-   Descripción
-   Usuario creador (automático)
-   Departamento solicitante (automático)
-   Fecha de creación (automático)

### Campos opcionales

-   Adjuntos (imágenes o documentos)

------------------------------------------------------------------------

## 7. 🗂 Tipos de Solicitud

-   Verificación de estudio
-   Validación de reporte
-   Anulación de factura
-   Validación de seguro
-   Corrección administrativa
-   Otro

------------------------------------------------------------------------

## 8. 🔄 Asignación de Tickets

El sistema utilizará **asignación automática balanceada (Round Robin)**:

-   Los tickets se distribuyen equitativamente entre usuarios del
    departamento Imagen.
-   Siempre existe un responsable asignado.
-   El administrador puede reasignar tickets.

------------------------------------------------------------------------

## 9. 💬 Sistema de Respuestas

-   Comunicación tipo chat.
-   Múltiples respuestas por ticket.
-   Participantes permitidos:
    -   Solicitante
    -   Responsable asignado
    -   Miembros del departamento Imagen

Usuarios externos no pueden participar.

------------------------------------------------------------------------

## 10. 📎 Adjuntos

Se permitirá adjuntar:

-   Imágenes
-   Documentos

Los archivos quedarán asociados al ticket.

------------------------------------------------------------------------

## 11. 🔔 Notificaciones

El sistema enviará **notificaciones internas** únicamente.

Eventos que generan notificación:

-   Ticket asignado
-   Nueva respuesta
-   Ticket finalizado
-   Ticket cancelado

No se enviarán correos electrónicos.

------------------------------------------------------------------------

## 12. 📊 Estados del Ticket

  Estado       Descripción
  ------------ ------------------------
  Pendiente    Ticket recién creado
  En proceso   Responsable trabajando
  Finalizado   Resuelto y cerrado
  Cancelado    Creado por error

------------------------------------------------------------------------

## 13. ❌ Eliminación de Tickets

Los tickets **no pueden eliminarse**.

Solo pueden cancelarse (queda registro histórico).

------------------------------------------------------------------------

## 14. 🔒 Cierre del Ticket

-   El Departamento Imagen finaliza el ticket.
-   El cierre es inmediato.
-   El ticket NO puede reabrirse.
-   Si surge un nuevo problema, debe crearse otro ticket.

------------------------------------------------------------------------

## 15. 👁 Visibilidad

-   Cada usuario ve únicamente sus tickets.
-   El departamento Imagen ve tickets asignados al departamento.
-   No existe visibilidad global entre departamentos.

------------------------------------------------------------------------

## 16. 👤 Gestión de Usuarios

-   Los usuarios son creados únicamente por el administrador.
-   No existe auto-registro.
-   Usuarios asociados a datos institucionales.

------------------------------------------------------------------------

## 17. ✅ Validaciones

El sistema obligará completar los campos requeridos antes de crear un
ticket.

No se permiten tickets incompletos.

------------------------------------------------------------------------

## 18. 🧾 Historial y Trazabilidad

Cada ticket almacenará:

-   Fecha de creación
-   Usuario creador
-   Responsable asignado
-   Conversaciones
-   Archivos adjuntos
-   Fecha de cierre
-   Estado final

------------------------------------------------------------------------

## 19. 🎯 Alcance Funcional

El sistema NO almacenará información clínica del paciente.

La información del paciente será introducida manualmente dentro de la
descripción del ticket por el solicitante.

------------------------------------------------------------------------

## 20. 🚀 Resultado Esperado

El sistema permitirá:

-   Reducir llamadas internas.
-   Mejorar control administrativo.
-   Aumentar eficiencia del departamento Imagen.
-   Mantener auditoría completa de solicitudes.

------------------------------------------------------------------------

## ✅ Estado del Documento

**Levantamiento funcional completo --- Versión 1.0**
