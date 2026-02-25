# fount

A dependency injection / IoC container with sync and async resolution, deferred resolution, scoped caching, and multiple named namespaces. Used by `consequent` and `portcullis` for wiring dependencies.

## Mental Model

Register values or factories under string keys. Resolve them by name — either eagerly (sync `get`/`invoke`) or lazily (async `resolve`/`inject`, which will wait if the dependency hasn't been registered yet). Separate namespaces keep concerns isolated.

## Quick Start

```typescript
import { fount } from 'fount'

// Register
fount().register('port', 8080)
fount().registerFactory('timestamp', () => Date.now())
fount().registerFactory('db', ['host', 'port'], (host, port) => connect(host, port))

// Async resolve (waits for unregistered deps to appear)
const port = await fount().resolve('port')
const { host, port: p } = await fount().resolveAll(['host', 'port'])
const result = await fount().inject(['host', 'port'], (host, port) => `${host}:${port}`)

// Sync resolve (deps must already be registered, no promises in chain)
const port = fount().get('port')
const result = fount().invoke(['host', 'port'], (host, port) => `${host}:${port}`)
```

## Registration Methods

```typescript
fount().register('key', value)                          // static value
fount().registerFactory('key', () => value)             // factory (default: re-runs on every resolve)
fount().registerFactory('key', ['dep1'], (d) => ...)   // factory with explicit deps
fount().registerFactory('key', () => ..., 'static')    // computed once, cached forever
fount().registerFactory('key', () => ..., 'scoped')    // cached per scope
fount().registerModule('lodash')                        // npm module by name
```

### Factory Lifecycles

| Lifecycle | Behavior | Use when |
|---|---|---|
| `'factory'` (default) | Re-invoked on every resolve | Mutable instances, IDs, timestamps |
| `'static'` | Invoked once, result cached forever | Config, singletons |
| `'scoped'` | Invoked once per scope name, cached per scope | Request-scoped objects |

## Namespaces

All calls use the `'default'` namespace unless you specify one:

```typescript
fount().register('key', val)           // default namespace
fount('myns').register('key', val)     // 'myns' namespace

// Period-delimited shorthand accesses other namespaces
await fount().resolve('myns.key')      // same as fount('myns').resolve('key')
```

## Deferred Resolution (key feature)

Async methods wait for dependencies that haven't been registered yet — register order doesn't matter:

```typescript
const valuePromise = fount().resolve('laterValue')  // starts waiting

setTimeout(() => fount().register('laterValue', 42), 1000)

const value = await valuePromise  // 42 — resolves once registered
```

## Scoped Resolution

```typescript
fount().registerFactory('requestId', () => generateId(), 'scoped')

const id1 = await fount().resolve('requestId', 'request-A')  // new id
const id2 = await fount().resolve('requestId', 'request-A')  // same id (cached)
const id3 = await fount().resolve('requestId', 'request-B')  // new id (different scope)

fount().purgeScope('request-A')   // free cached values for this scope
fount().purgeScopes()             // free all scope caches
```

## Bulk Configuration

```typescript
fount({
  default: {
    host: 'localhost',
    port: 8080,
    dbPool: { factory: () => createPool() },        // factory lifecycle
    sessionStore: { scoped: () => createStore() },  // scoped lifecycle
    startTime: { static: () => Date.now() }         // static lifecycle
  },
  database: {
    host: 'db.example.com'
  }
})
```

## Dependency Identification

```typescript
// By argument name — fragile with minifiers, useful in development
fount().registerFactory('conn', (host, port) => connect(host, port))

// By explicit array — safe for production, required when minified
fount().registerFactory('conn', ['host', 'port'], (host, port) => connect(host, port))
fount().inject(['host', 'port'], (host, port) => { ... })
```

**Always use the explicit array form in production code.**

## Gotchas

- `get()`/`invoke()` are sync — they throw if deps aren't already registered or if any dep returns a Promise.
- `resolve()`/`inject()` are async — they wait indefinitely for missing deps; make sure you always register what you defer to avoid hanging promises.
- Namespace isolation is strict: `fount('a').register('key', 1)` is invisible to `fount('b').resolve('key')`.
- `registerModule('lodash')` loads the npm module; if it exports a function with resolvable params, fount invokes it; otherwise it provides it as-is.

## Utility

```typescript
fount().canResolve('key')              // boolean — can be resolved right now (no waiting)
fount().canResolve(['k1', 'k2'])
fount().keys()                         // all keys in namespace
fount.allKeys()                        // all keys across all namespaces
fount.namespaces()                     // list of namespace names
fount().purge()                        // remove all keys from namespace
fount.purgeAll()                       // remove everything everywhere
fount.log()                            // print current state (debugging)
```

## Used By

- `consequent` — injects actor model dependencies during module loading
- `portcullis` — wires configuration and service components
