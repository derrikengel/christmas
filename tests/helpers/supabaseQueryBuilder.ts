import { vi } from 'vitest'

export interface QueryResult<T> {
  data: T
  error: { message: string } | null
}

export interface QueryBuilder<T> {
  select: ReturnType<typeof vi.fn>
  insert: ReturnType<typeof vi.fn>
  update: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  in: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  single: ReturnType<typeof vi.fn>
  returns: ReturnType<typeof vi.fn>
  then: <TResult1 = QueryResult<T>, TResult2 = never>(
    resolve?: ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>
}

// A chainable, awaitable fake Supabase query builder for composable tests.
// Every method returns the builder itself so calls can chain like the real
// client (e.g. .select().eq().order()), and it resolves like a promise via
// .then() so `await supabase.from(...).select(...)` works against the mock.
// `.returns()` is a real postgrest-js method used by useGifts.ts to assert an
// embedded-select's result type — a no-op here since the mock's result shape
// is already whatever the test fixture provides.
export function createQueryBuilder<T>(result: QueryResult<T>): QueryBuilder<T> {
  const builder: QueryBuilder<T> = {
    select: vi.fn(() => builder),
    insert: vi.fn(() => builder),
    update: vi.fn(() => builder),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    in: vi.fn(() => builder),
    order: vi.fn(() => builder),
    single: vi.fn(() => builder),
    returns: vi.fn(() => builder),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  }
  return builder
}
