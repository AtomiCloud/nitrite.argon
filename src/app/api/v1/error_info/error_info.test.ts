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
    const res = await list();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(ids);
  });
});

describe('GET /api/v1/error_info/[slug]', () => {
  it.each(ids)('returns { id, version, schema, title } for %s', async id => {
    const res = await call(id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(['id', 'schema', 'title', 'version']);
    expect(body.id).toBe(id);
    expect(body.version).toBe('v1');
    expect(typeof body.title).toBe('string');
    expect(body.schema).toMatchObject({ type: 'object' });
  });

  it('serves the schema generated for that error class', async () => {
    const body = await (await call('email_not_verified')).json();
    expect(body.schema).toEqual(schemas.AggregatedError);
    expect(body.title).toBe('Email Not Verified');
  });

  it('answers 404 { message } for an unknown slug', async () => {
    const res = await call('nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ message: "Error 'nope' not found" });
  });

  it('every registry entry has a schema in schema.json', () => {
    for (const p of problems.values()) expect(schemas).toHaveProperty(p.schemaKey);
    for (const p of problems.values()) expect(p.schemaKey).toBe(p.type.name);
  });
});
