import * as _ from 'fauxdash'

function resolveFunction (
  state: any,
  containerName: string,
  key: string,
  value: Function,
  dependencies: string[],
  store: (val: any) => any,
  scopeName?: string
): any {
  let hasPromises = false
  const args = dependencies.map((dependencyKey) => {
    const dependencyValue = state.resolve(containerName, dependencyKey, scopeName)
    if (_.isPromisey(dependencyValue)) {
      hasPromises = true
    }
    return dependencyValue
  })
  if (hasPromises) {
    return _.applyWhen(value, args).then(store)
  }
  return store(value.apply(null, args))
}

function factoryResolver (
  state: any,
  containerName: string,
  key: string,
  value: any,
  dependencies?: string[]
): (store: (val: any) => any, scopeName?: string) => any {
  return function factory (store, scopeName) {
    if (_.isFunction(value)) {
      let dependencyContainer = containerName
      if ((value as any).__npm) {
        dependencyContainer = key
      }
      if (dependencies && state.canResolve(dependencyContainer, dependencies, scopeName)) {
        let promises = false
        const args = dependencies.map((depKey) => {
          const val = state.resolve(dependencyContainer, depKey, scopeName)
          if (_.isPromisey(val)) {
            promises = true
          }
          return val
        })
        if (promises) {
          return _.applyWhen(value, args)
        }
        return value.apply(null, args)
      }
    }
    return value
  }
}

function scopedResolver (
  state: any,
  containerName: string,
  key: string,
  value: any,
  dependencies?: string[]
): (store: (val: any) => any, scopeName?: string) => any {
  return function scoped (store, scopeName) {
    if (_.isFunction(value)) {
      if (dependencies && state.canResolve(containerName, dependencies, scopeName)) {
        return resolveFunction(state, containerName, key, value, dependencies, store, scopeName)
      }
      return function deferred () {
        if (dependencies && state.canResolve(containerName, dependencies, scopeName)) {
          return resolveFunction(state, containerName, key, value, dependencies, store, scopeName)
        }
        return undefined
      }
    }
    return store(value)
  }
}

function staticResolver (
  state: any,
  containerName: string,
  key: string,
  value: any,
  dependencies?: string[]
): (store: (val: any) => any) => any {
  const store = (x: any) => x
  if (_.isFunction(value) && !_.isStub(value)) {
    if (!dependencies || dependencies.length === 0) {
      return function noDeps () {
        return value()
      }
    }
    if (dependencies && state.canResolve(containerName, dependencies)) {
      const val = resolveFunction(state, containerName, key, value, dependencies, store)
      return function staticResolved () {
        return val
      }
    }
    let resolvedValue: any
    return function deferred (storeFn) {
      if (resolvedValue) {
        return resolvedValue
      }
      return new Promise((resolve) => {
        if (dependencies && state.canResolve(containerName, dependencies)) {
          const resolved = resolveFunction(state, containerName, key, value, dependencies, storeFn)
          if (_.isPromisey(resolved)) {
            resolved.then((r: any) => {
              resolvedValue = r
              resolve(r)
            })
          } else {
            resolvedValue = resolved as any
            resolve(resolved as any)
          }
        } else {
          resolve(value)
        }
      })
    }
  }
  return function staticValue () {
    return value
  }
}

type resolver = (containerName: string, key: string, value: any, dependencies?: string[]) => (store: (val: any) => any) => any

export default function createResolvers (state: any): {
  factory: resolver
  scoped: resolver
  static: resolver
} {
  return {
    factory: factoryResolver.bind(null, state),
    scoped: scopedResolver.bind(null, state),
    static: staticResolver.bind(null, state)
  }
}
