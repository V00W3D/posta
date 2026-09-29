// TYPE: Functional
// ROLE: Idempotencia del alta de postas (reexporta el registro genérico de utils).
// RESPONSIBILITY: Conservar el punto de import histórico sin duplicar el registro.
// MAIN OPERATION: Reexporta claveIdempotente/idemBuscar/idemGuardar/_resetIdem de utils/idempotencia.ts.

export {
	claveIdempotente,
	idemBuscar,
	idemGuardar,
	_resetIdem
} from '../../../utils/idempotencia.ts';
