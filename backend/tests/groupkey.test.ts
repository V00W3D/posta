import { describe, expect, test } from 'bun:test';
import { groupKey } from '../src/api/modules/social/notifications-svc.ts';

// H2: los 11 formatos de agrupaKey fijados. Colisión = notificación tragada.
describe('groupKey', () => {
	test('pins all eleven formats', () => {
		expect(groupKey('seg', 't')).toBe('seg:t');
		expect(groupKey('sol', 't', 'o')).toBe('sol:t:o');
		expect(groupKey('amistad', 't', 'o')).toBe('amistad:t:o');
		expect(groupKey('mejor', 't', 'o')).toBe('mejor:t:o');
		expect(groupKey('pareja', 't', 'o')).toBe('pareja:t:o');
		expect(groupKey('acep', 't')).toBe('acep:t');
		expect(groupKey('dm', 'c')).toBe('dm:c');
		expect(groupKey('moderacion', 'advertir', 'o')).toBe('moderacion:advertir:o');
		expect(groupKey('invitacion', 'g', 'm')).toBe('invitacion:g:m');
		expect(groupKey('solicitud', 'g')).toBe('solicitud:g');
		expect(groupKey('adhesion', 'p')).toBe('adhesion:p');
		expect(groupKey('msg', 'p')).toBe('msg:p');
		expect(groupKey('resuelta', 'p')).toBe('resuelta:p');
	});
});
