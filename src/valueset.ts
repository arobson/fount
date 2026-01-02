import * as _ from 'fauxdash'

class ValueSet {
  private definitions: Map<string, any>
  private scopeIndex: Map<string, string[]>
  private scopeCache: Map<string, Map<string, any>>

  constructor () {
    this.definitions = new Map()
    this.scopeIndex = new Map()
    this.scopeCache = new Map()
  }

  get keys (): IterableIterator<string> {
    return this.definitions.keys()
  }

  get scopes (): IterableIterator<string> {
    return this.scopeCache.keys()
  }

  addKeyScope (key: string, scopeName: string): void {
    const keyScopes = this.scopeIndex.get(key) || []
    keyScopes.push(scopeName)
    this.scopeIndex.set(key, keyScopes)
  }

  cache (key: string, value: any, scopeName: string): any {
    const scope = this.scopeCache.get(scopeName) || new Map<string, any>()
    if (!this.scopeCache.has(scopeName)) {
      this.scopeCache.set(scopeName, scope)
    }
    this.addKeyScope(key, scopeName)
    const clone = _.clone(value)
    scope.set(key, clone)
    return clone
  }

  define (key: string, value: any): any {
    this.definitions.set(key, value)
    return value
  }

  hasKey (key: string): boolean {
    return this.definitions.has(key)
  }

  removeKeyScope (key: string): void {
    const keyScopes = this.scopeIndex.get(key)
    if (!keyScopes) {
      return
    }
    keyScopes.forEach((scopeName) => {
      const cache = this.scopeCache.get(scopeName)
      if (cache) {
        cache.delete(key)
      }
    })
    this.scopeIndex.delete(key)
  }

  resolve (key: string, scopeName: string): any {
    const scope = this.scopeCache.get(scopeName)
    if (scope && scope.has(key)) {
      return this.scopeCache.get(scopeName)?.get(key)
    }
    const value = this.definitions.get(key)
    if (_.isFunction(value)) {
      return value(this.store.bind(this, key, scopeName), scopeName)
    }
    return this.store(key, scopeName, value)
  }

  store (key: string, scopeName: string, value: any): any {
    if (_.isPromisey(value)) {
      return value.then((x: any) => this.cache(key, x, scopeName))
    }
    return this.cache(key, value, scopeName)
  }

  purgeAll (): void {
    this.purgeDefinitions()
    this.purgeScopes()
  }

  purgeDefinition (key: string): void {
    this.definitions.delete(key)
    this.removeKeyScope(key)
  }

  purgeDefinitions (): void {
    this.definitions.clear()
  }

  purgeScope (scopeName?: string): void {
    this.scopeCache.delete(scopeName as string)
  }

  purgeScopes (): void {
    this.scopeCache.clear()
  }
}

export default ValueSet
