import path from 'path'

// eslint-disable-next-line no-undef
const globalAny = global as typeof globalThis & {
  _: any
  sinon: any
  describe: any
  it: any
  beforeEach: any
  beforeAll: any
}

globalAny._ = require('fauxdash')
globalAny.sinon = require('sinon')

function findParent (mod: NodeModule): NodeModule {
  if (mod.parent) {
    return findParent(mod.parent)
  }
  return mod
}

const parent = findParent(module)
try {
  parent.paths.push(path.join(process.cwd(), 'node_modules'))
} catch (e) {
  console.log(parent)
  console.log(e)
}
