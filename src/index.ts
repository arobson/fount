import debugFactory from 'debug'
import path from 'path'
import fs from 'fs'
import * as _ from 'fauxdash'
import Fount from './fount'
import { getContainerName, getKey } from './utility'
import createResolvers from './resolvers'

const debug = debugFactory('fount')
const DEFAULT = 'default'
const STATIC = 'static'

let parent: NodeModule | undefined
const state = new Fount()
const resolvers = createResolvers(state)
const getDisplay = process.env.DEBUG ? displayDependency : function () {}

type Lifecycle = 'factory' | 'scoped' | 'static'

type RegistrationOptions = {
  scoped?: any
  static?: any
  factory?: any
}

function allKeys (): string[] {
  return Array.from(state.namespaces).reduce((acc: string[], n) => {
    Array.from(state.keys(n) as IterableIterator<string>).forEach((k) => {
      acc.push(n === DEFAULT ? k : [n, k].join('.'))
    })
    return acc
  }, [])
}

function checkDependencies (fn: any, dependencies: string[]): string[] | undefined {
  if (_.isFunction(fn) && !_.isStub(fn)) {
    return !dependencies.length ? _.getArguments(fn) : dependencies
  }
  return undefined
}

function configure (config?: Record<string, Record<string, any>>): void {
  const containerNames = Object.keys(config || {})
  containerNames.forEach((containerName) => {
    const containerConfig = (config || {})[containerName]
    const keys = Object.keys(containerConfig)
    keys.forEach((key) => {
      const opt: RegistrationOptions | any = containerConfig[key]
      let dependency: any
      let lifecycle: Lifecycle | undefined
      if (_.isObject(opt)) {
        if (opt.scoped) {
          lifecycle = 'scoped'
          dependency = opt.scoped
        } else if (opt.static) {
          lifecycle = 'static'
          dependency = opt.static
        } else if (opt.factory) {
          lifecycle = 'factory'
          dependency = opt.factory
        }
      }
      if (!dependency) {
        dependency = opt
        lifecycle = _.isFunction(opt) ? 'factory' : 'static'
      }
      register(containerName, key, dependency, lifecycle)
    })
  })
}

function displayDependency (obj: any): any {
  if (_.isFunction(obj)) {
    return obj.name || 'anonymous function'
  }
  if (_.isString(obj) || _.isNumber(obj) || Array.isArray(obj) || _.isDate(obj)) {
    return obj
  }
  if (_.isPlainObject(obj)) {
    return '[Object Literal]'
  }
  return obj.constructor?.name || '[Object]'
}

function findParent (mod: NodeModule): NodeModule {
  if (parent) {
    return parent
  }
  if (mod.parent) {
    return findParent(mod.parent)
  }
  parent = mod
  return mod
}

function get (containerName: string, key: string | string[], scopeName: string = DEFAULT): any {
  const missingKeys = state.getMissingDependencies(containerName, key as any, scopeName)
  if (missingKeys.length > 0) {
    throw new Error(`Fount could not resolve the following dependencies: ${missingKeys.join(', ')}`)
  }
  if (Array.isArray(key)) {
    return key.reduce((acc: Record<string, any>, k) => {
      acc[k] = state.resolve(containerName, k, scopeName)
      return acc
    }, {})
  }
  return state.resolve(containerName, key, scopeName)
}

function getArguments (
  containerName: string,
  dependencies: string[],
  fn: Function,
  scopeName?: string
): any[] {
  const deps = checkDependencies(fn, dependencies) || []
  const missingKeys = state.getMissingDependencies(containerName, deps, scopeName)
  if (missingKeys.length > 0) {
    throw new Error(`Fount could not resolve the following dependencies: ${missingKeys.join(', ')}`)
  }

  return deps.map((key) => {
    const parts = key.split(/[._]/)
    let ctrName = containerName
    let depKey = key
    if (parts.length > 1) {
      ctrName = getContainerName(containerName, parts)
      depKey = getKey(parts)
    }
    return get(ctrName, depKey, scopeName || DEFAULT)
  })
}

function getLoadedModule (name: string): any {
  const parentModule = findParent(module)
  const regex = new RegExp(name)
  const candidate = _.find(parentModule.children, (child: any) => {
    return regex.test(child.id) && _.contains(child.id.split('/'), name)
  })
  if (candidate) {
    candidate.exports.__npm = candidate.exports.__npm || true
    return candidate.exports
  }
  return undefined
}

function getModuleFromInstalls (name: string): any {
  const parentModule = findParent(module)
  const installPath = _.find(parentModule.paths, (p: string) => {
    const modPath = path.join(p, name)
    return fs.existsSync(modPath)
  })
  let mod
  if (installPath) {
    mod = require(path.join(installPath, name))
    mod.__npm = mod.__npm || true
  }
  return mod
}

function invoke (
  containerName: string,
  dependencies: string[] | Function,
  fn?: Function,
  scopeName: string = DEFAULT
): any {
  if (_.isFunction(dependencies)) {
    scopeName = fn ? fn.toString() : DEFAULT
    fn = dependencies as Function
    dependencies = []
  }
  const args = getArguments(containerName, dependencies as string[], fn as Function, scopeName)
  if (args.length === 0) {
    return (fn as Function)()
  }
  return (fn as Function).apply(null, args)
}

function inject (
  containerName: string,
  dependencies: string[] | Function,
  fn?: Function,
  scopeName: string = DEFAULT
): any {
  if (_.isFunction(dependencies)) {
    scopeName = fn ? fn.toString() : DEFAULT
    fn = dependencies as Function
    dependencies = []
  }
  const args = getArguments(containerName, dependencies as string[], fn as Function, scopeName)
  return _.applyWhen(fn, args)
}

function register (...parameters: any[]): void {
  let containerName = parameters[0]
  let key = parameters[1]
  const parts = key.split(/[._]/)
  if (parts.length > 1) {
    containerName = getContainerName(containerName, parts)
    key = getKey(parts)
  }
  const args2 = parameters[2]
  const args3 = parameters[3]
  const args4 = parameters[4]
  // function passed for value, no dependency list
  if (_.isFunction(args2)) {
    registerFunction(containerName, key, args2, [], args3)
  }
  // function passed for value with preceding dependency list
  else if (_.isFunction(args3)) {
    registerFunction(containerName, key, args3, args2, args4)
  }
  // values were passed directly
  else {
    registerValues(containerName, key, args2, args3)
  }
}

function registerValues (
  containerName: string,
  key: string,
  values: any,
  lifecycle: Lifecycle = STATIC
): void {
  if (lifecycle !== 'static' && lifecycle !== 'scoped' && lifecycle !== 'factory') {
    lifecycle = STATIC
  }
  debug(`Registering key "${key}" for container "${containerName}" with "${lifecycle}: ${getDisplay(values)}`)
  const value = resolvers[lifecycle](containerName, key, values)
  state.register(containerName, key, value)
}

function registerFunction (
  containerName: string,
  key: string,
  fn: Function,
  dependencies: string[],
  lifecycle: Lifecycle = STATIC
): void {
  const deps = checkDependencies(fn, dependencies) || []
  debug(`Registering key "${key}" for container "${containerName}" with "${lifecycle}: ${getDisplay(deps)}`)
  const value = (resolvers as any)[lifecycle](containerName, key, fn, deps)
  state.register(containerName, key, value)
}

function registerModule (containerName: string, name: string): any {
  const mod = getLoadedModule(name) || getModuleFromInstalls(name)
  if (mod) {
    const lifecycle: Lifecycle = _.isFunction(mod) ? 'factory' : 'static'
    register(containerName, name, mod, lifecycle)
  } else {
    debug(`Fount could not find NPM module ${name}`)
  }
  return mod
}

function registerAsValue (containerName: string, key: string, val: any): void {
  register(containerName, key, function registerValue () { return val })
}

function resolve (containerName: string, key: string | string[], scopeName?: string): Promise<any> {
  const value = get(containerName, key, scopeName || DEFAULT)
  if (Array.isArray(key)) {
    return whenKeys(value)
  }
  return _.isPromisey(value) ? value : Promise.resolve(value)
}

function setModule (mod: NodeModule): void {
  parent = mod
}

function whenKeys (hash: Record<string, any>): Promise<Record<string, any>> {
  const resolved: Record<string, any> = {}
  const keys = Object.keys(hash)
  const promises = keys.reduce((acc: Promise<any>[], key) => {
    const value = hash[key]
    resolved[key] = undefined
    if (!_.isPromisey(value)) {
      resolved[key] = value
    } else {
      acc.push(value.then((x: any) => { resolved[key] = x }))
    }
    return acc
  }, [])

  return Promise.all(promises)
    .then(() => resolved)
}

type ContainerApi = {
  canResolve: (dependencies: string | string[], scopeName?: string) => boolean
  get: (key: string | string[], scopeName?: string) => any
  invoke: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  inject: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  keys: () => string[]
  register: (...parameters: any[]) => void
  registerModule: (name: string) => any
  registerAsValue: (key: string, val: any) => void
  resolve: (key: string | string[], scopeName?: string) => Promise<any>
  purge: () => void
  purgeScope: (scopeName: string) => void
  purgeScopes: () => void
}

type FountConfig = Record<string, Record<string, any>>

type FountApi = {
  (containerName: string): ContainerApi
  (config: FountConfig): void
  canResolve: (dependencies: string | string[], scopeName?: string) => boolean
  containers: () => string[]
  get: (key: string | string[], scopeName?: string) => any
  invoke: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  inject: (dependencies: string[] | Function, fn?: Function, scopeName?: string) => any
  allKeys: () => string[]
  keys: () => string[]
  namespaces: () => string[]
  register: (...parameters: any[]) => void
  registerModule: (name: string) => any
  registerAsValue: (key: string, val: any) => void
  resolve: (key: string | string[], scopeName?: string) => Promise<any>
  purge: () => void
  purgeAll: () => void
  purgeScope: (scopeName: string) => void
  purgeScopes: () => void
  scopes(): string[]
  setModule: (mod: NodeModule) => void
  log: () => void
}

const fount = (function (containerName: string | FountConfig): ContainerApi | void {
  if (_.isObject(containerName)) {
    configure(containerName as FountConfig)
    return undefined
  }
  const container = containerName as string
  return {
    canResolve: state.canResolve.bind(state, container),
    get: get.bind(undefined, container),
    invoke: invoke.bind(undefined, container),
    inject: inject.bind(undefined, container),
    keys: () => Array.from(state.keys(container) as IterableIterator<string>),
    namespaces: () => Array.from(state.namespaces),
    register: register.bind(undefined, container),
    registerModule: registerModule.bind(undefined, container),
    registerAsValue: registerAsValue.bind(undefined, container),
    resolve: resolve.bind(undefined, container),
    scopes: state.scopes.bind(state, container),
    purge: state.purge.bind(state, container),
    purgeScope: state.purgeScope.bind(state, container),
    purgeScopes: state.purgeScope.bind(state, container)
  } as ContainerApi
}) as FountApi

fount.canResolve = state.canResolve.bind(state, DEFAULT)
fount.containers = () => Array.from(state.namespaces)
fount.get = get.bind(undefined, DEFAULT)
fount.invoke = invoke.bind(undefined, DEFAULT)
fount.inject = inject.bind(undefined, DEFAULT)
fount.allKeys = allKeys
fount.keys = () => Array.from(state.keys(DEFAULT) as IterableIterator<string>)
fount.namespaces = () => Array.from(state.namespaces)
fount.register = register.bind(undefined, DEFAULT)
fount.registerModule = registerModule.bind(undefined, DEFAULT)
fount.registerAsValue = registerAsValue.bind(undefined, DEFAULT)
fount.resolve = resolve.bind(undefined, DEFAULT)
fount.scopes = state.scopes.bind(state, DEFAULT)
fount.purge = state.purge.bind(state)
fount.purgeAll = state.purgeAll.bind(state)
fount.purgeScope = state.purgeScope.bind(state, DEFAULT)
fount.purgeScopes = state.purgeScope.bind(state, DEFAULT)
fount.setModule = setModule

fount.log = function log () {
  console.log(state)
}

export = fount
