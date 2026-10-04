// TYPE: Contract
// ROLE: API pública de la feature buscador (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: sugerencias de mapa y cuentas.
export {
	flattenSuggestions,
	requestSuggestions,
	applySuggestionUrl
} from './sugerencias';
/** Tipos públicos del buscador. */
export type { SuggestionsQ } from './sugerencias';
