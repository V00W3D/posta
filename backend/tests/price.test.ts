import { describe, expect, test } from 'bun:test';
import { priceIssue } from '../src/contracts/esquemas.ts';

// Single price rule: backend validation and frontend pre-check derive here.
describe('priceIssue', () => {
	test('accepts plain integers and decimals', () => {
		expect(priceIssue('10')).toBeNull();
		expect(priceIssue('10.5')).toBeNull();
		expect(priceIssue('10.55')).toBeNull();
	});
	test('accepts thousands dots and comma decimals', () => {
		expect(priceIssue('1.234,56')).toBeNull();
		expect(priceIssue('  20 ')).toBeNull();
	});
	test('rejects bad format', () => {
		expect(priceIssue('abc')).toBe('format');
		expect(priceIssue('10.123')).toBeNull();
		expect(priceIssue('12,345')).toBe('format');
		expect(priceIssue('-5')).toBe('format');
		expect(priceIssue('')).toBe('format');
		expect(priceIssue(10)).toBe('format');
	});
	test('rejects zero and negatives', () => {
		expect(priceIssue('0')).toBe('range');
		expect(priceIssue('0,00')).toBe('range');
	});
});
