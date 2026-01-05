import debugFactory from 'debug';
import _ from 'fauxdash';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

const debug = debugFactory('fount');
const DEFAULT = 'default';
const STATIC = 'static';

type Lifecycle = 'factory' | 'scoped' | 'static'

type Resolver = {
  namespace: string
  key: string
  lifecycle: Lifecycle
  get: () => any
  getForScope: (scope: string) => any
  resolve: () => Promise<any>
  resolveForScope: (scope: string) => Promise<any>
}

type Container = {
  name: string
  resolvers: Map<string, Resolver>
  scopes: Map<string, Map<string, any>>
}

type Waiter = {
  resolve: (value: any) => void
  reject: (error: Error) => void
  promise: Promise<any>
  waiting: boolean
}

type Store = {
  containers: Map<string, Container>
  waiting: Map<string, Waiter[]>
}

type ContainerApi = {
  canResolve: (dependencies: string | string[], scopeName?: string) => boolean
  get: (key: string, scopeName?: string) => any
  getAll: (keys: string[], scopeName?: string) => Record<string, any>
  invoke: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  inject: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => Promise<any>
  keys: () => string[]
  register: (key: string, value: any) => void
  registerFactory: (key: string, ...params: any[]) => void
  registerModule: (name: string) => void
  resolve: (key: string, scopeName?: string) => Promise<any>
  resolveAll: (key: string[], scopeName?: string) => Promise<Record<string, any>>
  purge: () => void
  purgeScope: (scopeName: string) => void
  purgeScopes: () => void
  scopes(): string[]
}

type Fount = {
  (namespace?: string): ContainerApi
  (config: Record<string, any>): void
  canResolve: (dependencies: string | string[], scopeName?: string) => boolean
  get: (key: string, scopeName?: string) => any
  getAll(keys: string[], scopeName?: string): Record<string, any>
  invoke: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  inject: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => Promise<any>
  allKeys: () => string[]
  keys: () => string[]
  namespaces: () => string[]
  register: (key: string, value: any) => void
  registerFactory: (key: string, ...params: any[]) => void
  registerModule: (name: string) => void
  resolve: (key: string, scopeName?: string) => Promise<any>
  resolveAll: (keys: string[], scopeName?: string) => Promise<Record<string, any>>
  purge: (namespace: string) => void
  purgeAll: () => void
  purgeScope: (namespace: string, scopeName: string) => void
  purgeScopes: (namespace: string) => void
  scopes(): string[]
  log: () => void
}

function canResolve (store: Store, keys: string | string[]): boolean {
  if (!Array.isArray(keys)) {
    keys = [keys];
  }
  return keys.reduce((acc: boolean, key: string) => {
    if (!acc) {
      return acc;
    }
    const { namespace, key: keyName } = getKeyAndContainerNames(key);
    const container = getContainer(store, namespace);
    if (!container) {
      return false;
    }
    return container.resolvers.has(keyName);
  }, true);
}

function cacheScopeValue (store: Store, namespace: string, key: string, value: any, scopeName: string): any {
  const scope = getScope(store, namespace, scopeName);
  scope.set(key, _.clone(value));
  return value;
}

function checkDependencies (fn: any, dependencies: string[]): string[] {
  if (_.isFunction(fn) && !_.isStub(fn)) {
    return !dependencies || !dependencies.length ? _.getArguments(fn) : dependencies;
  }
  return [];
}

function checkWaiters (store: Store): void {
  const resolved: string[] = [];
  let checkAgain = false;
  store.waiting.forEach((waiters, compositeKey) => {
    if (canResolve(store, compositeKey)) {
      resolved.push(compositeKey);
      try {
        const { namespace, key } = getKeyAndContainerNames(compositeKey);
        resolveSingleAsync(store, namespace, key)
          .then((value) => {
            checkAgain = true;
            waiters.forEach(w => {
              if (w.waiting) {
                w.resolve(value);
                w.waiting = false;
              }
            });
          });
      } catch (e) {
        waiters.forEach(w => {
          if (w.waiting) {
            w.reject(e as Error);
            w.waiting = false;
          }
        });
      }
    }
  });
  resolved.forEach(w => {
    store.waiting.delete(w);
  });
  if (checkAgain) {
    checkWaiters(store);
  }
}

function createContainer (store: Store, name: string): Container {
  const container: Container = {
    name,
    resolvers: new Map<string, Resolver>(),
    scopes: new Map<string, Map<string, any>>()
  };

  store.containers.set(name, container);
  return container;
}

function createResolverFromValue (
  store: Store,
  namespace: string,
  key: string,
  value: any,
  lifecycle: Lifecycle = 'static'): Resolver {
  if (namespace === DEFAULT) {
    const { namespace: ns, key: k } = getKeyAndContainerNames(key);
    namespace = ns;
    key = k;
  }
  const resolver = {
    namespace,
    key,
    lifecycle,
    get: () => value,
    getForScope: (scope: string) => value,
    resolve: async () => Promise.resolve(value),
    resolveForScope: async (scope: string) => Promise.resolve(value)
  };
  storeResolver(store, resolver);
  checkWaiters(store);
  return resolver;
}

function createResolverFromFactory (
  store: Store,
  namespace: string,
  key: string,
  ...params: any[]
): Resolver {
  let resolver: Resolver;
  let dependencies: string[];
  let fn: Function;
  let lifecycle: Lifecycle;
  if (namespace === DEFAULT) {
    const { namespace: ns, key: k } = getKeyAndContainerNames(key);
    namespace = ns;
    key = k;
  }
  if (Array.isArray(params[0])) {
    dependencies = params[0] as string[];
    fn = params[1] as Function;
    lifecycle = params.length === 3 ? params[2] : 'factory';
  } else {
    fn = params[0];
    dependencies = _.getArguments(fn);
    lifecycle = params.length === 2 ? params[1] : 'factory';
  }

  if (lifecycle === STATIC) {
    let staticValue: any;
    const invocation = () => {
      if (staticValue === undefined) {
        staticValue = invoke(store, dependencies, fn);
      }
      return staticValue;
    };
    const injection = async () => {
      if (staticValue === undefined) {
        staticValue = await inject(store, dependencies, fn);
      }
      return staticValue;
    };
    resolver = {
      namespace,
      key,
      lifecycle,
      get: invocation,
      getForScope: invocation,
      resolve: injection,
      resolveForScope: injection
    };
  } else {
    const invocation = (scope: string) => {
      let result: any;
      if (lifecycle === 'scoped' || scope !== DEFAULT) {
        if (hasScopeValue(store, namespace, key, scope)) {
          result = getScopeValue(store, namespace, key, scope);
        } else {
          result = invoke(store, dependencies, fn, scope);
          cacheScopeValue(store, namespace, key, result, scope);
        }
      } else {
        result = invoke(store, dependencies, fn);
      }
      return result;
    };
    const injection = async (scope: string) => {
      let result: any;
      if (lifecycle === 'scoped' || scope !== DEFAULT) {
        if (hasScopeValue(store, namespace, key, scope)) {
          result = getScopeValue(store, namespace, key, scope);
        } else {
          result = await inject(store, dependencies, fn, scope);
          cacheScopeValue(store, namespace, key, result, scope);
        }
      } else {
        result = await inject(store, dependencies, fn);
      }
      return result;
    };
    resolver = {
      namespace,
      key,
      lifecycle,
      get: () => invocation(DEFAULT),
      getForScope: (scope: string) => invocation(scope),
      resolve: async () => injection(DEFAULT),
      resolveForScope: async (scope: string) => injection(scope)
    };
  }
  storeResolver(store, resolver);
  checkWaiters(store);
  return resolver;
}

function createResolverFromModule (
  store: Store,
  namespace: string,
  key: string,
  lifecycle: Lifecycle = 'static',
  dependencies?: string[]
): Resolver {
  const invocation = () => {
    const mod = getLoadedModule(store, key) || getModuleFromInstalls(store, key);
    if (mod && mod.__esModule) {
      return mod.default || mod;
    } else if ((_.isFunction(mod) || _.isStub(mod)) && dependencies && !canResolve(store, dependencies)) {
      return invoke(store, dependencies, mod);
    }
    return mod;
  };
  const injection = async () => {
    let mod = getLoadedModule(store, key) || getModuleFromInstalls(store, key);
    if (!mod) {
      mod = await getLoadedModuleAsync(store, key);
    }
    if (mod && (mod.__esModule || mod.default)) {
      mod = mod.default || mod;
    }
    if ((_.isFunction(mod) || _.isStub(mod)) && dependencies && !canResolve(store, dependencies)) {
      return inject(store, dependencies, mod);
    }
    return mod;
  };

  const resolver = {
    namespace,
    key,
    lifecycle,
    get: invocation,
    getForScope: invocation,
    resolve: injection,
    resolveForScope: injection
  };
  storeResolver(store, resolver);
  checkWaiters(store);
  return resolver;
}

function createResolversFromMap (store: Store, config: Record<string, any>): void {
  Object.keys(config).forEach((namespace) => {
    const containerConfig = config[namespace];
    Object.keys(containerConfig).forEach((key) => {
      const obj = containerConfig[key];
      const { namespace: ns, key: k } = getKeyAndContainerNames(`${namespace}.${key}`);
      let lifecycle = 'static';
      let value: any;
      if (_.has(obj, 'scoped')) {
        lifecycle = 'scoped';
        value = obj.scoped;
      } else if (_.has(obj, 'factory')) {
        lifecycle = 'factory';
        value = obj.factory;
      } else if (_.has(obj, 'static')) {
        value = obj.static;
      } else {
        value = obj;
      }
      const isFunction = _.isFunction(value);
      if (isFunction) {
        createResolverFromFactory(store, ns, k, value, lifecycle as Lifecycle);
      } else {
        createResolverFromValue(store, ns, k, value, lifecycle as Lifecycle);
      }
    });
  });
  checkWaiters(store);
}

function createStore (): Store {
  return {
    containers: new Map<string, Container>(),
    waiting: new Map<string, Array<Waiter>>()
  };
}

function createWaiter (store: Store, namespace: string, key: string): Promise<any> {
  let waiter: Promise<any>; // eslint-disable-line
  waiter = new Promise<any>((resolve, reject) => {
    const compositeKey = `${namespace}.${key}`;
    if (!store.waiting.has(compositeKey)) {
      store.waiting.set(compositeKey, []);
    }
    const waiters = store.waiting.get(compositeKey)!;
    waiters.push({
      resolve,
      reject,
      promise: waiter,
      waiting: true
    });
  });
  return waiter;
}

// function findParent (store: Store, mod: NodeJS.Module): NodeJS.Module {
//   if (store.parentModule) {
//     return store.parentModule
//   }
//   if (require.main) {
//     setParentStoreModule(store, require.main)
//     return require.main
//   }
//   setParentStoreModule(store, mod)
//   return mod
// }

function getArgumentsAsync (
  store: Store,
  dependencies: string[],
  fn: Function,
  scopeName?: string
): Promise<Record<string, any>> {
  const deps = checkDependencies(fn, dependencies) || [];
  return resolveAllAsync(store, deps, scopeName);
}

function getArgumentsSync (
  store: Store,
  dependencies: string[],
  fn: Function,
  scopeName?: string
): Record<string, any> {
  const deps = checkDependencies(fn, dependencies) || [];
  const missingKeys = getMissingDependencies(store, deps, scopeName);
  if (missingKeys.length > 0) {
    throw new Error(`Fount could not resolve the following dependencies: ${missingKeys.join(', ')}`);
  }
  return resolveAllSync(store, deps, scopeName);
}

function getAllKeys (store: Store): string[] {
  let keys: string[] = [];
  getNamespaces(store).forEach((n) => {
    const namespaceKeys = getAllKeysInNamespace(store, n);
    keys = keys.concat(namespaceKeys.map((k) => {
      return n === DEFAULT ? k : `${n}.${k}`;
    }));
  });
  return keys;
}

function getAllKeysInNamespace (store: Store, namespace: string): string[] {
  const container = getContainer(store, namespace);
  if (!container) {
    return [];
  }
  return Array.from(container.resolvers.keys());
}

function getContainer (store: Store, namespace: string = DEFAULT): Container | undefined {
  return store.containers.get(namespace);
}

function getOrCreateContainer (store: Store, namespace: string = DEFAULT): Container {
  if (!store.containers.has(namespace)) {
    createContainer(store, namespace);
  }
  return store.containers.get(namespace)!;
}

function getKeyAndContainerNames (specifier: string): { namespace: string; key: string } {
  const parts = specifier.split(/[._]/);
  let namespace = DEFAULT;
  let key = specifier;
  if (parts.length > 1) {
    namespace = parts.slice(0, -1).join('.');
    key = parts.slice(-1)[0];
  }
  return { namespace, key };
}

function getLoadedModule (store: Store, name: string): any {
  try {
    return require(name);
  } catch (e) {
    return undefined;
  }
}

async function getLoadedModuleAsync (store: Store, name: string): Promise<any> {
  try {
    return require(name);
  } catch (e) {
    // Fall back to dynamic import for ESM-only packages
    return import(name);
  }
}

function getMissingDependencies (store: Store, dependencies: string | string[], scopeName?: string): string[] {
  const dependencyList = ([] as string[]).concat(dependencies as string[]);
  return dependencyList.reduce((acc: string[], key: string) => {
    const keyList = ([] as string[]).concat(key as string);
    keyList.forEach((k) => {
      const { namespace, key } = getKeyAndContainerNames(k);
      pushMissingKey(store, namespace, key, acc);
    });
    return acc;
  }, []);
}

function getModuleFromInstalls (store: Store, name: string): any {
  // const installPath = _.find(parentModule.paths, (p: string) => {
  //   const modPath = path.join(p, name);
  //   return fs.existsSync(modPath);
  // });
  // let mod;
  // if (installPath) {
  //   mod = require(path.join(installPath, name));
  //   mod.__npm = mod.__npm || true;
  // }
  // return mod;
  return null;
}

function getNamespaces (store: Store): string[] {
  return Array.from(store.containers.keys());
}

function getScope (store: Store, namespace: string, scopeName: string): Map<string, any> {
  const container = getOrCreateContainer(store, namespace);
  let scope = container.scopes.get(scopeName);
  if (!scope) {
    scope = new Map<string, any>();
    container.scopes.set(scopeName, scope);
  }
  return scope;
}

function getScopeValue (store: Store, namespace: string, key: string, scopeName: string): any {
  const scope = getScope(store, namespace, scopeName);
  return scope.get(key);
}

function getScopeListForNamespace (store: Store, namespace: string): string[] {
  const container = getContainer(store, namespace);
  if (!container) {
    return [];
  }
  return Array.from(container.scopes.keys());
}

function hasKey (store: Store, namespace: string, key: string): boolean {
  const container = getContainer(store, namespace);
  if (!container) {
    return false;
  }
  return container.resolvers.has(key);
}

function hasScopeValue (store: Store, namespace: string, key: string, scopeName: string): boolean {
  const scope = getScope(store, namespace, scopeName);
  return scope.has(key);
}

function invoke (
  store: Store,
  dependencies: string[] | Function,
  fn?: Function,
  scopeName: string = DEFAULT
): any {
  if (_.isFunction(dependencies)) {
    scopeName = fn ? fn.toString() : DEFAULT;
    fn = dependencies as Function;
    dependencies = [];
  }
  const args = getArgumentsSync(store, dependencies as string[], fn as Function, scopeName);
  if (Object.keys(args).length === 0) {
    return (fn as Function)();
  }
  const list = Object.keys(args).map((k) => args[k]);
  return (fn as Function).apply(null, list);
}

function inject (
  store: Store,
  dependencies: string[] | Function,
  fn?: Function,
  scopeName: string = DEFAULT
): Promise<any> {
  if (_.isFunction(dependencies)) {
    scopeName = fn ? fn.toString() : DEFAULT;
    fn = dependencies as Function;
    dependencies = [];
  }
  const args = getArgumentsAsync(store, dependencies as string[], fn as Function, scopeName);
  let list = [];
  return args
    .then((resolvedArgs) => {
      list = Object.keys(resolvedArgs).map((k) => resolvedArgs[k]);
      return (fn as Function).apply(null, list);
    });
}

function purgeAll (store: Store): void {
  store.containers.clear();
}

function purgeNamespace (store: Store, namespace: string): void {
  const container = getContainer(store, namespace);
  if (!container) {
    return;
  }
  container.resolvers.clear();
  container.scopes.clear();
  store.containers.delete(namespace);
}

function purgeScope (store: Store, namespace: string, scopeName: string): void {
  const container = getContainer(store, namespace);
  if (!container) {
    return;
  }
  container.scopes.delete(scopeName);
}

function purgeScopes (store: Store, namespace: string): void {
  const container = getContainer(store, namespace);
  if (!container) {
    return;
  }
  container.scopes.clear();
}

function pushMissingKey (store: Store, namespace: string, key: string, acc: string[]): string[] {
  const originalKey = `${namespace}.${key}`;
  const { namespace: containerName, key: keyName } = getKeyAndContainerNames(originalKey);
  const container = getContainer(store, containerName);
  if (!container || !hasKey(store, containerName, keyName)) {
    acc.push(originalKey);
  }
  return acc;
}

function resolveAllAsync (store: Store, keys: string[], scopeName: string = DEFAULT): Promise<Record<string, any>> {
  const resolutions = keys.map((k) => {
    const { namespace, key: keyName } = getKeyAndContainerNames(k);
    return resolveSingleAsync(store, namespace, keyName, scopeName)
      .then((value) => {
        return { namespace, key: k, value };
      });
  });
  return Promise.all(resolutions)
    .then((values) => {
      return values.reduce((acc: Record<string, any>, item) => {
        acc[item.key] = item.value;
        return acc;
      }, {});
    });
}

function resolveSingleAsync (store: Store, namespace: string, key: string, scopeName?: string): Promise<any> {
  scopeName = scopeName || DEFAULT;
  const container = getContainer(store, namespace);
  const resolver = container ? container.resolvers.get(key) : undefined;
  const missing = getMissingDependencies(store, `${namespace}.${key}`, scopeName);
  if (missing.length > 0 || !container || !resolver) {
    return createWaiter(store, namespace, key);
  }
  if (scopeName && scopeName !== DEFAULT) {
    return resolver.resolveForScope(scopeName);
  }
  return resolver.resolve();
}

function resolveAllSync (store: Store, keys: string[], scopeName: string = DEFAULT): Record<string, any> {
  const results = keys.map((k) => {
    const { namespace, key: keyName } = getKeyAndContainerNames(k);
    const value = resolveSingleSync(store, namespace, keyName, scopeName);
    return { namespace, key: k, value };
  });
  return results.reduce((acc: Record<string, any>, item) => {
    acc[item.key] = item.value;
    return acc;
  }, {});
}

function resolveSingleSync (store: Store, namespace: string, key: string, scopeName?: string): any {
  scopeName = scopeName || DEFAULT;
  const container = getContainer(store, namespace);
  if (!container) {
    throw new Error(`Fount could not resolve dependencies for key '${key}' in container '${namespace}'`);
  }
  const missing = getMissingDependencies(store, `${namespace}.${key}`, scopeName);
  if (missing.length > 0) {
    throw new Error(`Fount could not resolve the following dependencies: ${missing.join(', ')} for key '${key}' in container '${namespace}'`);
  }
  const resolver = container.resolvers.get(key);
  if (!resolver) {
    throw new Error(`Fount could not resolve key '${key}' in container '${namespace}'`);
  }
  if (scopeName && scopeName !== DEFAULT) {
    return resolver.getForScope(scopeName);
  }
  return resolver.get();
}

function storeResolver (store: Store, resolver: Resolver): void {
  const container = getOrCreateContainer(store, resolver.namespace);
  container.resolvers.set(resolver.key, resolver);
}

function waitFor (store: Store, namespace: string, key: string, scopeName?: string): Promise<any> {
  scopeName = scopeName || DEFAULT;
  const container = getContainer(store, namespace);
  const resolver = container ? container.resolvers.get(key) : undefined;
  const missing = getMissingDependencies(store, `${namespace}.${key}`, scopeName);
  if (missing.length > 0 || !container || !resolver) {
    return createWaiter(store, namespace, key);
  }
  if (scopeName && scopeName !== DEFAULT) {
    return resolver.resolveForScope(scopeName);
  }
  return resolver.resolve();
}

function waitForAll (store: Store, keys: string[], scopeName?: string): Promise<Record<string, any>> {
  const resolutions = keys.map((k) => {
    const { namespace, key: keyName } = getKeyAndContainerNames(k);
    return waitFor(store, namespace, keyName, scopeName)
      .then((value) => {
        return { namespace, key: k, value };
      });
  });
  return Promise.all(resolutions)
    .then((values) => {
      return values.reduce((acc: Record<string, any>, item) => {
        acc[item.key] = item.value;
        return acc;
      }, {});
    });
}

function waitForInjection (
  store: Store,
  dependencies: string[] | Function,
  fn?: Function,
  scopeName: string = DEFAULT
): Promise<any> {
  if (_.isFunction(dependencies)) {
    scopeName = fn ? fn.toString() : DEFAULT;
    fn = dependencies as Function;
    dependencies = [];
  }
  const deps = checkDependencies(fn, dependencies as string[]) || [];
  const args = waitForAll(store, deps);
  let list = [];
  return args
    .then((resolvedArgs) => {
      list = Object.keys(resolvedArgs).map((k) => resolvedArgs[k]);
      return (fn as Function).apply(null, list);
    });
}

const centralStore = createStore();
function createFount (): Fount {
  const api = {
    canResolve: canResolve.bind(null, centralStore),
    get: resolveSingleSync.bind(null, centralStore, DEFAULT),
    getAll: resolveAllSync.bind(null, centralStore),
    invoke: invoke.bind(null, centralStore),
    inject: inject.bind(null, centralStore),
    allKeys: getAllKeys.bind(null, centralStore),
    keys: getAllKeysInNamespace.bind(null, centralStore, DEFAULT),
    namespaces: getNamespaces.bind(null, centralStore),
    register: createResolverFromValue.bind(null, centralStore, DEFAULT),
    registerFactory: createResolverFromFactory.bind(null, centralStore, DEFAULT),
    registerModule: createResolverFromModule.bind(null, centralStore, DEFAULT),
    resolve: resolveSingleAsync.bind(null, centralStore, DEFAULT),
    resolveAll: resolveAllAsync.bind(null, centralStore),
    purge: purgeNamespace.bind(null, centralStore),
    purgeAll: purgeAll.bind(null, centralStore),
    purgeScope: purgeScope.bind(null, centralStore),
    purgeScopes: purgeScopes.bind(null, centralStore),
    scopes: getScopeListForNamespace.bind(null, centralStore, DEFAULT),
    log: () => {
      debug('Fount Store:');
      debug(JSON.stringify(centralStore, null, 2));
    }
  };
  const initializer = (namespaceOrConfig?: string | Record<string, any>): any => {
    namespaceOrConfig = namespaceOrConfig || DEFAULT;
    if (_.isString(namespaceOrConfig)) {
      const namespace = namespaceOrConfig as string;
      return {
        canResolve: canResolve.bind(null, centralStore),
        get: resolveSingleSync.bind(null, centralStore, namespace),
        getAll: resolveAllSync.bind(null, centralStore),
        invoke: invoke.bind(null, centralStore),
        inject: inject.bind(null, centralStore),
        keys: getAllKeysInNamespace.bind(null, centralStore, namespace),
        register: createResolverFromValue.bind(null, centralStore, namespace),
        registerFactory: createResolverFromFactory.bind(null, centralStore, namespace),
        registerModule: createResolverFromModule.bind(null, centralStore, namespace),
        resolve: resolveSingleAsync.bind(null, centralStore, namespace),
        resolveAll: resolveAllAsync.bind(null, centralStore),
        purge: purgeNamespace.bind(null, centralStore, namespace),
        purgeScope: purgeScope.bind(null, centralStore, namespace),
        purgeScopes: purgeScopes.bind(null, centralStore, namespace),
        scopes: getScopeListForNamespace.bind(null, centralStore, namespace)
      };
    } else if (_.isObject(namespaceOrConfig)) {
      const config = namespaceOrConfig as Record<string, any>;
      createResolversFromMap(centralStore, config);
    }
  };
  initializer.canResolve = api.canResolve;
  initializer.get = api.get;
  initializer.getAll = api.getAll;
  initializer.invoke = api.invoke;
  initializer.inject = api.inject;
  initializer.allKeys = api.allKeys;
  initializer.keys = api.keys;
  initializer.namespaces = api.namespaces;
  initializer.register = api.register;
  initializer.registerFactory = api.registerFactory;
  initializer.registerModule = api.registerModule;
  initializer.resolve = api.resolve;
  initializer.resolveAll = api.resolveAll;
  initializer.purge = api.purge;
  initializer.purgeAll = api.purgeAll;
  initializer.purgeScope = api.purgeScope;
  initializer.purgeScopes = api.purgeScopes;
  initializer.scopes = api.scopes;
  initializer.log = api.log;
  return initializer as Fount;
}

const fount = createFount();
export {
  ContainerApi, fount,
  Fount
};
