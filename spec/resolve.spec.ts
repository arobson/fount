import './setup'
import fount from '../dist/index.js'

describe('Resolving', function () {
  beforeAll(function () {
    fount.setModule(module)
  })

  describe('with dependencies', function () {
    beforeAll(function () {
      fount.register('an value!', 'ohhai')
    })

    it('should resolve correctly', async function () {
      expect(await fount.resolve('an value!')).toBe('ohhai')
    })
  })

  describe('when resolving sinon.stub', function () {
    const stub = sinon.stub()
    let result

    beforeAll(function () {
      fount.register('aStub', stub)
      return fount.inject(function (aStub) {
        result = aStub
      })
    })

    it('should resolve the stub as a function', function () {
      expect(result).toBe(stub)
    })
  })

  describe('when resolving a function with unresolvable dependencies', function () {
    const fn = function (x, y, z) {
      return x + y + z
    }
    let result
    beforeAll(function () {
      fount.register('unresolvable', fn)
      return fount.inject(function (unresolvable) {
        result = unresolvable(1, 2, 3)
      })
    })

    it('should resolve the stub as a function', function () {
      expect(result).toBe(6)
    })
  })

  describe('when resolving functions', function () {
    describe('without dependencies', function () {
      describe('when registered normally', function () {
        beforeAll(function () {
          fount.register('simpleFn', function () {
            return 'hello, world!'
          })
        })

        it('should resolve the function\'s result', async function () {
          expect(await fount.resolve('simpleFn')).toBe('hello, world!')
        })
      })

      describe('when registered as a value', function () {
        beforeAll(function () {
          fount.registerAsValue('simpleFn2', function () {
            return 'hello, world!'
          })
        })

        it('should resolve to the function', async function () {
          const fn = await fount.resolve('simpleFn2')
          const resolved = await fn()
          expect(resolved).toBe('hello, world!')
        })
      })
    })

    describe('with dependency on a list', function () {
      beforeAll(function () {
        fount.register('simpleList', [1, 2, 3])
      })

      it('should resolve to the list', async function () {
        const resolved = await fount.resolve('simpleList')
        expect(resolved).toEqual([1, 2, 3])
      })
    })

    const a = { one: 1 }

    describe('with static lifecycle', function () {
      beforeAll(function () {
        fount.register('a', function () {
          return a
        })
        fount.register('b', 2)
        fount.register('c', new Promise(resolve => resolve(3)))
        fount.register('line', ['a', 'b', 'c'], function (a, b, c) {
          return 'easy as ' + a.one + ', ' + b + ', ' + c + '!'
        })
      })

      it('should resolve function\'s dependencies', async function () {
        const resolved = await fount.resolve('line')
        expect(resolved).toBe('easy as 1, 2, 3!')
      })
    })

    describe('with initially unmet dependencies', function () {
      let calls = 0
      function delayed (a2, b2, c2 = 1) {
        calls++
        return a2 + b2 + c2
      }
      beforeEach(function () {
        fount.register('delayed', delayed)
      })

      it('should resolve to the function if called beforeEach dependencies are registered', async function () {
        const resolved = await fount.resolve('delayed')
        expect(resolved).toBe(delayed)
      })

      describe('after dependencies are registered', function () {
        beforeEach(function () {
          fount.register('delayed', delayed)
          fount.register('a2', 1)
          fount.register('b2', 10)
          fount.register('c2', 100)
        })

        it('should resolve to function result', async function () {
          const resolved = await fount.resolve('delayed')
          expect(resolved).toBe(111)
        })

        it('should not call function after initial resolution', async function () {
          await fount.resolve('delayed')
          await fount.resolve('delayed')
          await fount.resolve('delayed')
          expect(calls).toBe(2)
        })
      })
    })

    describe('when modifying static dependency', function () {
      beforeEach(async function () {
        fount.register('a', function () {
          return a
        })
        fount.register('b', 2)
        fount.register('c', new Promise(resolve => resolve(3)))
        fount.register('line', ['a', 'b', 'c'], function (a, b, c) {
          return 'easy as ' + a.one + ', ' + b + ', ' + c + '!'
        })
        await fount.resolve('line')
        a.one = 'DURP'
      })

      it('should resolve to original value', async function () {
        const resolved = await fount.resolve('line')
        expect(resolved).toBe('easy as 1, 2, 3!')
      })
    })

    describe('with multiple calls to a scopes', function () {
      const obj = { x: 1 }
      beforeAll(function () {
        fount.register('o', function () {
          return obj
        }, 'scoped')

        fount.register('getX', function (o) {
          return o.x
        }, 'scoped')

        return fount.resolve('getX', 'testScope')
      })

      it('should resolve correctly', async function () {
        const resolved = await fount.resolve('getX', 'testScope')
        expect(resolved).toBe(1)
      })
    })

    describe('with multiple scopes', function () {
      const obj = { x: 1 }
      describe('in scope default', function () {
        beforeAll(function () {
          fount.register('o', function () {
            return obj
          }, 'scoped')

          fount.register('getX', ['o'], function (o) {
            return o.x
          }, 'scoped')
        })

        it('should resolve correctly', async function () {
          const resolved = await fount.resolve(['o', 'getX'])
          expect(resolved).toEqual({ o: { x: 1 }, getX: 1 })
        })
      })

      describe('in scope custom', function () {
        beforeAll(async function () {
          fount.register('o', function () {
            return obj
          }, 'scoped')

          fount.register('getX', ['o'], function (o) {
            return o.x
          }, 'scoped')

          await fount.resolve(['o', 'getX'])
          obj.x = 10
        })

        it('should resolve indepedent results', async function () {
          const resolved = await fount.resolve(['o', 'getX'], 'custom')
          expect(resolved).toEqual({ o: { x: 10 }, getX: 10 })
        })
      })

      describe('back to default', function () {
        beforeAll(async function () {
          fount.register('o', function () {
            return obj
          }, 'scoped')

          fount.register('getX', ['o'], function (o) {
            return o.x
          }, 'scoped')

          await fount.resolve(['o', 'getX'])
          obj.x = 10
        })

        it('should resolve original scoped results', async function () {
          const scoped = await fount.resolve(['o', 'getX'], 'custom')
          expect(scoped).toEqual({ o: { x: 10 }, getX: 10 })
          const resolved = await fount.resolve(['o', 'getX'])
          expect(resolved).toEqual({ o: { x: 1 }, getX: 1 })
        })
      })
    })

    describe('with factory lifecycle', function () {
      const obj = { x: 1 }
      describe('in scope default', function () {
        beforeAll(function () {
          fount.register('o2', function () {
            return obj
          }, 'factory')
          fount.register('getX2', ['o2'], function (o) {
            return o.x
          }, 'factory')
        })

        it('should resolve correctly', async function () {
          const resolved = await fount.resolve(['o2', 'getX2'])
          expect(resolved).toEqual({ o2: { x: 1 }, getX2: 1 })
        })
      })

      describe('after changing property', function () {
        beforeAll(async function () {
          fount.register('o2', function () {
            return obj
          }, 'factory')
          fount.register('getX2', ['o2'], function (o) {
            return o.x
          }, 'factory')
          await fount.resolve(['o2', 'getX2'])
          obj.x = 10
        })

        it('should resolve to new result showing change', async function () {
          const resolved = await fount.resolve(['o2', 'getX2'])
          expect(resolved).toEqual({
            o2: { x: 10 }, getX2: 10
          })
        })
      })
    })

    describe('when checking to see if key can be resolved', function () {
      describe('with existing and missing dependencies', function () {
        beforeAll(function () {
          fount.register('met', 'true')
          fount.register('one.a', 1)
          fount('two').register('b', 2)
        })

        it('should correctly resolve a check across multiple containers', function () {
          expect(fount.canResolve(['one.a', 'two.b'])).toBe(true)
        })

        it('should resolve existing dependency', function () {
          expect(fount.canResolve('met')).toBe(true)
        })

        it('should not resolve missing dependency', function () {
          expect(fount.canResolve('unmet')).toBe(false)
        })

        it('should not resolve missing dependency in non-default container from npm', function () {
          expect(fount.canResolve('special.when')).toBe(false)
        })
      })
    })

    describe('when resolving missing keys', function () {
      it('should throw meaningful error message', function () {
        expect(() => {
          fount.resolve(['lol', 'rofl'])
        }).toThrow('Fount could not resolve the following dependencies: lol, rofl')
      })
    })
  })

  describe('when resolving across multiple containers', function () {
    beforeAll(function () {
      fount.register('three.a', 3)
      fount('three').register('b', 4)
      fount('three').register('c', 4.5)
      fount.register('four.c', 5)
    })

    it('should resolve correct values', async function () {
      const resolved = await fount.resolve(['three.a', 'three.b', 'four.c'], function (results) {
        return results
      })
      expect(resolved).toEqual({
        'three.a': 3,
        'three.b': 4,
        'four.c': 5
      })
    })
  })

  describe('when registering and resolving 10k of keys', function () {
    it('should register 10k keys in the same container in 50 ms', function () {
      const container = fount('new.sync')
      const time = Date.now()
      let i = 1
      while (i < 10000) {
        container.register(`${i}`, Promise.resolve(i))
        i += 1
      }
      const elapsed = Date.now() - time
      expect(elapsed).toBeLessThan(50)
    })

    it('should resolve 10k keys from the same container in 150 ms', function () {
      const container = fount('new.sync')
      const time = Date.now()
      const promises = []
      let i = 1
      while (i < 10000) {
        promises.push(container.resolve(`${i}`))
        i += 1
      }
      return Promise.all(promises).then(() => {
        const elapsed = Date.now() - time
        expect(elapsed).toBeLessThan(150)
      })
    })
  })

  afterEach(function () {
    fount.purgeAll()
  })
})
