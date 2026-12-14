import { describe, expect, it, vi } from 'vitest';
import { passengerApi, toPassengerRequest, toSavedPassenger } from './passenger-api';

const fields = { fullName: 'Tan', gender: 'M', passportNumber: 'K1', passportExpiry: '05-01-2030' };
const ok = (data: unknown) => Promise.resolve({ ok: true, data, status: 200 });
const bad = () =>
  Promise.reject({
    ok: false,
    data: null,
    status: 409,
    statusText: 'x',
    error: {
      type: 'https://errors.example/docs/lapras/nitrite/zinc/api/v1/passenger_conflict',
      title: 'Dup',
      status: 409,
      detail: 'Already saved',
    },
  });

describe('passengerApi', () => {
  it('maps a created passenger to the owned model and scopes by user', async () => {
    // Arrange
    const client = { vPassengerCreate: vi.fn(() => ok({ id: 'p', fullName: 'Tan' })) };
    // Act
    const r = await passengerApi(client as never).create('u1', fields, 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: { fullName: 'Tan' } });
    expect(client.vPassengerCreate).toHaveBeenCalledWith('u1', '1.0', fields);
  });

  it('returns a classified failure, not a raw problem, on update errors', async () => {
    // Arrange
    const client = { vPassengerUpdate: vi.fn(bad) };
    // Act
    const r = await passengerApi(client as never).update('p', 'u1', fields, 'fail');
    // Assert
    expect(r).toMatchObject({ ok: false, problem: { kind: 'conflict', message: 'Already saved' } });
  });

  it('deletes with the owner scope', async () => {
    // Arrange
    const client = { vPassengerDelete: vi.fn(() => ok(null)) };
    // Act
    const r = await passengerApi(client as never).remove('p', 'u1', 'fail');
    // Assert
    expect(r).toEqual({ ok: true, data: null });
    expect(client.vPassengerDelete).toHaveBeenCalledWith('p', '1.0', { userId: 'u1' });
  });
});

describe('passenger mappers', () => {
  it('toPassengerRequest copies exactly the four form fields', () => {
    // Arrange
    const input = { ...fields, stray: 'x' };
    // Act
    const r = toPassengerRequest(input);
    // Assert
    expect(r).toEqual(fields);
  });

  it('toSavedPassenger defaults a missing name to an empty string', () => {
    // Arrange
    const named = { id: 'p', fullName: 'Tan' };
    const unnamed = { id: 'p' };
    // Act
    const a = toSavedPassenger(named);
    const b = toSavedPassenger(unnamed);
    // Assert
    expect(a).toEqual({ fullName: 'Tan' });
    expect(b).toEqual({ fullName: '' });
  });
});
