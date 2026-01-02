import './setup'
import fount from '../dist/index.js'

describe('Fount', function () {
  describe('Container', function () {
    it('should be empty', function () {
      expect(Array.from(fount.containers())).toEqual([])
      expect(Array.from(fount.keys())).toEqual([])
      expect(Array.from(fount.scopes)).toEqual([])
    })

    it('should add and resolve container', async function () {
      fount('a').register('b', 'c')

      expect(Array.from(fount.namespaces())).toEqual(['a'])
      expect(Array.from(fount('a').keys())).toEqual(['b'])
      expect(Array.from(fount.scopes('default'))).toEqual([])
      const resolved = await fount('a').resolve('b')
      expect(resolved).toEqual('c')
      expect(Array.from(fount.scopes('default'))).toEqual([])
    })

    it('should add and resolve scope', async function () {
      fount('a').register('d', 'e')

      expect(Array.from(fount.namespaces())).toEqual(['a'])
      expect(Array.from(fount('a').keys())).toEqual(['b', 'd'])
      const resolvedB = await fount('a').resolve('b')
      const resolvedD = await fount('a').resolve('d', 'f')
      expect(resolvedB).toEqual('c')
      expect(resolvedD).toEqual('e')
      expect(Array.from(fount('a').scopes())).toEqual(['f'])
    })

    it('should support multiple containers', async function () {
      fount('g').register('h', 'i')
      fount('j').register('k', 'l')

      expect(Array.from(fount.namespaces())).toEqual(['a', 'g', 'j'])
      const resolvedA = await fount('a').resolve('b')
      const resolvedG = await fount('g').resolve('h')
      const resolvedJ = await fount('j').resolve('k')
      const resolvedD = await fount('a').resolve('d', 'f')
      const resolvedD2 = await fount('a').resolve('d', 'f2')
      expect(resolvedA).toEqual('c')
      expect(resolvedG).toEqual('i')
      expect(resolvedJ).toEqual('l')
      expect(resolvedD).toEqual('e')
      expect(resolvedD2).toEqual('e2')
      expect(Array.from(fount('a').keys())).toEqual(['b', 'd'])
      expect(Array.from(fount('g').keys())).toEqual(['h'])
      expect(Array.from(fount('j').keys())).toEqual(['k'])
    })

    it('should drop targeted keys', async function () {
      fount.drop('a', 'd')

      expect(Array.from(fount.namespaces)).toEqual(['a', 'g', 'j'])
      const resolvedA = await fount.resolve('a', 'b')
      const resolvedG = await fount.resolve('g', 'h')
      const resolvedJ = await fount.resolve('j', 'k')
      const resolvedD = await fount.resolve('a', 'd', 'f')
      const resolvedD2 = await fount.resolve('a', 'd', 'f2')
      expect(resolvedA).toEqual('c')
      expect(resolvedG).toEqual('i')
      expect(resolvedJ).toEqual('l')
      expect(resolvedD).toBeUndefined()
      expect(resolvedD2).toBeUndefined()
      expect(Array.from(fount.keys('a'))).toEqual(['b'])
      expect(Array.from(fount.keys('g'))).toEqual(['h'])
      expect(Array.from(fount.keys('j'))).toEqual(['k'])
      expect(Array.from(fount.scopes('a'))).toEqual(['default', 'f', 'f2'])
    })

    it('should drop targeted scopes', async function () {
      fount.purgeScope('a', 'f')

      expect(Array.from(fount.namespaces)).toEqual(['a', 'g', 'j'])
      const resolvedA = await fount.resolve('a', 'b')
      const resolvedG = await fount.resolve('g', 'h')
      const resolvedJ = await fount.resolve('j', 'k')
      const resolvedD2 = await fount.resolve('a', 'd', 'f2')
      expect(resolvedA).toEqual('c')
      expect(resolvedG).toEqual('i')
      expect(resolvedJ).toEqual('l')
      expect(resolvedD2).toBeUndefined()
      expect(Array.from(fount.keys('a'))).toEqual(['b'])
      expect(Array.from(fount.keys('g'))).toEqual(['h'])
      expect(Array.from(fount.keys('j'))).toEqual(['k'])
      expect(Array.from(fount.scopes('a'))).toEqual(['default', 'f2'])
    })

    it('should purge namespace', async function () {
      fount.purge('g')

      expect(Array.from(fount.namespaces)).toEqual(['a', 'j'])
      const resolvedA = await fount.resolve('a', 'b')
      const resolvedG = await fount.resolve('g', 'h')
      const resolvedJ = await fount.resolve('j', 'k')
      const resolvedD2 = await fount.resolve('a', 'd', 'f2')
      expect(resolvedA).toEqual('c')
      expect(resolvedG).toBeUndefined()
      expect(resolvedJ).toEqual('l')
      expect(resolvedD2).toBeUndefined()
      expect(Array.from(fount.keys('a'))).toEqual(['b'])
      expect(Array.from(fount.keys('g'))).toEqual([])
      expect(Array.from(fount.keys('j'))).toEqual(['k'])
      expect(Array.from(fount.scopes('a'))).toEqual(['default', 'f2'])
    })

    it('should purge all', async function () {
      fount.purgeAll()

      expect(Array.from(fount.namespaces)).toEqual([])
      const resolvedA = await fount.resolve('a', 'b')
      expect(resolvedA).toBeUndefined()
      expect(Array.from(fount.keys('a'))).toEqual([])
      expect(Array.from(fount.scopes('a'))).toEqual([])
    })
  })
})
