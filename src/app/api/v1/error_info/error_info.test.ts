import { describe, expect, it } from 'vitest';
import { problems } from '@/lib/errors/error_info';
import schemas from '@/lib/errors/schema.json';
import { GET as list } from './route';
import { GET as one } from './[slug]/route';

const ids = [
  'email_not_verified',
  'local_exception_error',
  'local_string_error',
  'local_unknown_error',
  'unauthenticated',
  'unauthorized',
];

const call = (slug: string) =>
  one(new Request(`http://localhost/api/v1/error_info/${slug}`), { params: Promise.resolve({ slug }) });

describe('GET /api/v1/error_info', () => {
  it('lists every registered error id', async () => {
    // Arrange: inputs are inline
    // Act
    const res = await list();
    const body = await res.json();
    // Assert
    expect(res.status).toBe(200);
    expect(body).toEqual(ids);
  });
});

describe('GET /api/v1/error_info/[slug]', () => {
  it.each(ids)('returns { id, version, schema, title } for %s', async id => {
    // Arrange: the table row is the arrangement
    // Act
    const res = await call(id);
    const body = await res.json();
    // Assert
    expect(res.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(['id', 'schema', 'title', 'version']);
    expect(body.id).toBe(id);
    expect(body.version).toBe('v1');
    expect(typeof body.title).toBe('string');
    expect(body.schema).toMatchObject({ type: 'object' });
  });

  it('serves the schema generated for that error class', async () => {
    // Arrange: inputs are inline
    // Act
    const body = await (await call('email_not_verified')).json();
    // Assert
    expect(body.schema).toEqual(schemas.AggregatedError);
    expect(body.title).toBe('Email Not Verified');
  });

  it('answers 404 { message } for an unknown slug', async () => {
    // Arrange: inputs are inline
    // Act
    const res = await call('nope');
    const body = await res.json();
    // Assert
    expect(res.status).toBe(404);
    expect(body).toEqual({ message: "Error 'nope' not found" });
  });

  it('every registry entry has a schema in schema.json', () => {
    // Arrange
    const entries = [...problems.values()];
    // Act
    const keys = entries.map(p => [p.schemaKey, p.type.name] as const);
    // Assert
    for (const [schemaKey] of keys) expect(schemas).toHaveProperty(schemaKey);
    for (const [schemaKey, className] of keys) expect(schemaKey).toBe(className);
  });
});
