import { describe, test, expect } from 'vitest';
import {
  loginSchema,
  registerSchema,
  eventSchema,
  validateData,
  formatZodError,
} from '../utils/validation';

describe('Frontend Validation Schemas', () => {
  describe('loginSchema', () => {
    test('should validate correct login data', () => {
      const validData = {
        email: 'user@example.com',
        password: 'password123',
      };

      const result = validateData(loginSchema, validData);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(validData);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });
  });

  describe('registerSchema', () => {
    test('should validate correct registration data', () => {
      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      };

      const result = validateData(registerSchema, validData);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(validData);
    });
  });

  describe('eventSchema', () => {
    test('should validate correct event data', () => {
      const validData = {
        title: 'My Event',
        description: 'A great event',
        startDate: '2025-12-01T10:00:00.000Z',
        endDate: '2025-12-01T12:00:00.000Z',
        location: 'Event Center',
        maxParticipants: '100',
        price: '29.99',
      };

      const result = validateData(eventSchema, validData);
      expect(result.success).toBe(true);
      expect(result.data.maxParticipants).toBe(100);
      expect(result.data.price).toBe(29.99);
    });

    test('should handle empty optional fields', () => {
      const validData = {
        title: 'My Event',
        startDate: '2025-12-01T10:00:00.000Z',
        description: '',
        endDate: '',
        location: '',
        maxParticipants: '',
        price: '',
      };

      const result = validateData(eventSchema, validData);
      expect(result.success).toBe(true);
      expect(result.data.maxParticipants).toBeUndefined();
      expect(result.data.price).toBeUndefined();
    });
  });

  describe('utility functions', () => {
    test('formatZodError should format errors correctly', () => {
      const mockError = {
        errors: [
          { path: ['name'], message: 'Name is required' },
          { path: ['email'], message: 'Invalid email' },
          { path: ['nested', 'field'], message: 'Nested field error' },
        ],
      };

      const formatted = formatZodError(mockError);
      expect(formatted).toEqual({
        name: 'Name is required',
        email: 'Invalid email',
        'nested.field': 'Nested field error',
      });
    });

    test('formatZodError should handle empty errors', () => {
      const formatted = formatZodError(null);
      expect(formatted).toEqual({});
    });

    test('validateData should return success for valid data', () => {
      const result = validateData(loginSchema, {
        email: 'test@example.com',
        password: 'password',
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(Object.keys(result.errors)).toHaveLength(0);
    });
  });

  describe('edge cases', () => {
    test('should handle different email formats', () => {
      const emails = [
        'user@domain.com',
        'user.name@domain.com',
        'user+tag@domain.com',
        'user@subdomain.domain.com',
      ];

      emails.forEach((email) => {
        const result = validateData(loginSchema, {
          email,
          password: 'password',
        });
        expect(result.success).toBe(true);
      });
    });
  });
});
