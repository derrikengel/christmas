import { vi } from 'vitest'

// A chainable, awaitable fake Supabase query builder for composable tests.
// Every method returns the builder itself so calls can chain like the real
// client (e.g. .select().eq().order()), and it resolves like a promise via
// .then() so `await supabase.from(...).select(...)` works against the mock.
export function createQueryBuilder(result) {
  const builder = {
    select: vi.fn(() => builder),
    insert: vi.fn(() => builder),
    update: vi.fn(() => builder),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    in: vi.fn(() => builder),
    order: vi.fn(() => builder),
    single: vi.fn(() => builder),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  }
  return builder
}
