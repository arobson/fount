import ValueSet from './valueset'
import { getContainerName, getKey } from './utility'

class Fount {
  private containers: Map<string, ValueSet>

  constructor () {
    this.containers = new Map()
  }

  get namespaces (): IterableIterator<string> {
    return this.containers.keys()
  }

  cacheScope (namespace: string, key: string, value: any, scopeName: string): void {
    this.register(namespace, key, value)
    const container = this.containers.get(namespace)
    container?.cache(key, value, scopeName)
  }

  canResolve (namespace: string, dependencies: string | string[], scopeName?: string): boolean {
    return this.getMissingDependencies(namespace, dependencies, scopeName).length === 0
  }

  drop (namespace: string, key: string): void {
    const container = this.containers.get(namespace)
    if (container) {
      container.purgeDefinition(key)
    }
  }

  getMissingDependencies (namespace: string, dependencies: string | string[], scopeName?: string): string[] {
    const dependencyList = ([] as string[]).concat(dependencies as string[])
    return dependencyList.reduce((acc: string[], key: string) => {
      const keyList = ([] as string[]).concat(key as string)
      keyList.forEach((k) => {
        this.pushMissingKey(namespace, k, acc)
      })
      return acc
    }, [])
  }

  keys (namespace: string): IterableIterator<string> | string[] {
    const container = this.containers.get(namespace)
    if (container) {
      return container.keys
    }
    return []
  }

  scopes (namespace: string): IterableIterator<string> | string[] {
    const container = this.containers.get(namespace)
    if (container) {
      return container.scopes
    }
    return []
  }

  purge (namespace: string): void {
    const container = this.containers.get(namespace)
    if (container) {
      container.purgeAll()
      this.containers.delete(namespace)
    }
  }

  purgeAll (): void {
    this.containers.clear()
  }

  purgeScope (namespace: string, scopeName: string): void {
    const container = this.containers.get(namespace)
    if (container) {
      container.purgeScope(scopeName)
    }
  }

  purgeScopes (namespace: string): void {
    const container = this.containers.get(namespace)
    if (container) {
      container.purgeScope()
    }
  }

  pushMissingKey (namespace: string, key: string, acc: string[]): string[] {
    const originalKey = key
    const parts = key.split(/[._]/)
    let containerName = namespace
    let keyName = key
    if (parts.length > 1) {
      containerName = getContainerName(namespace, parts)
      keyName = getKey(parts)
    }
    const container = this.containers.get(containerName)
    if (!container || !container.hasKey(keyName)) {
      acc.push(originalKey)
    }
    return acc
  }

  register (namespace: string, key: string, value: any): void {
    const container = this.containers.get(namespace) || new ValueSet()
    if (!this.containers.has(namespace)) {
      this.containers.set(namespace, container)
    }
    container.define(key, value)
  }

  resolve (namespace: string, key: string, scopeName: string = 'default'): any {
    const parts = key.split(/[._]/)
    let containerName = namespace
    let keyName = key
    if (parts.length > 1) {
      containerName = getContainerName(namespace, parts)
      keyName = getKey(parts)
    }
    const container = this.containers.get(containerName)
    if (container) {
      return container.resolve(keyName, scopeName)
    }
    return undefined
  }
}

export = Fount
