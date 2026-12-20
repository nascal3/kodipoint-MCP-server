import { describe, expect, it } from 'vitest';
import { userRole, withUserRole } from './users.tools';
import type { ApiResult } from '@/api-client/api-client.service';

function result(data: unknown, ok = true, status = 200): ApiResult {
  return { ok, status, data };
}

describe('userRole', () => {
  it('maps is_owner to administrator/member', () => {
    expect(userRole(true)).toBe('administrator');
    expect(userRole(false)).toBe('member');
  });

  it('returns undefined for non-boolean values', () => {
    expect(userRole(undefined)).toBeUndefined();
    expect(userRole('true')).toBeUndefined();
    expect(userRole(1)).toBeUndefined();
  });
});

describe('withUserRole', () => {
  it('adds role=administrator when is_owner is true', () => {
    const user = { id: 'u1', is_owner: true };
    const out = withUserRole(result(user));
    expect(out.data).toEqual({ ...user, role: 'administrator' });
  });

  it('adds role=member when is_owner is false', () => {
    const user = { id: 'u1', is_owner: false };
    const out = withUserRole(result(user));
    expect(out.data).toEqual({ ...user, role: 'member' });
  });

  it('leaves payloads without a boolean is_owner unchanged', () => {
    const user = { id: 'u1' };
    expect(withUserRole(result(user)).data).toBe(user);
  });

  it('leaves error and non-object results unchanged', () => {
    expect(withUserRole(result({ is_owner: true }, false, 500)).data).toEqual({
      is_owner: true,
    });
    expect(withUserRole(result('not json')).data).toBe('not json');
    expect(withUserRole(result([1, 2])).data).toEqual([1, 2]);
  });
});
