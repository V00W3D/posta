// TYPE: Contract
// ROLE: API pública del módulo events para otros módulos.
// RESPONSIBILITY: Re-exporta lo propio del módulo, nunca de otro módulo.
// DEFINED: publicación de eventos en el hub.
export { publish } from './socket.ts';
