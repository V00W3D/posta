// TYPE: Functional
// ROLE: Punto de composición del backend-ts: re-exporta la app real.
// RESPONSIBILITY: Exponer createApp y websocket sin lógica propia.
// MAIN OPERATION: Re-exporta config/http (los tests y el arranque usan esta vía).

export { createApp, websocket } from './config/http.ts';
