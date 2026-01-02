import './setup'
import fount from '../dist/index.js'

describe('Get', function () {
  beforeAll(function () {
    fount.setModule(module)
  })

  describe('with dependencies', function () {
    beforeAll(function () {
      fount.register('an value!', 'ohhai')
    })

    it('should get correctly', function () {
      expect(fount.get('an value!')).toBe('ohhai')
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

    it('should get the stub as a function', function () {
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

    it('should get the stub as a function', function () {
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

        it('should get the function\'s result', function () {
          this.timeout(100)
          expect(fount.get('simpleFn')).toBe('hello, world!')
        })
      })

      describe('when registered as a value', function () {
        beforeAll(function () {
          fount.registerAsValue('simpleFn2', function () {
            return 'hello, world!'
          })
        })

        it('should get to the function', function () {
          this.timeout(100)
          const fn = fount.get('simpleFn2')
          expect(fn()).toBe('hello, world!')
        })
      })
    })

    describe('with dependency on a list', function () {
      beforeAll(function () {
        fount.register('simpleList', [1, 2, 3])
      })

      it('should get to the list', function () {
        expect(fount.get('simpleList')).toEqual([1, 2, 3])
      })
    })

    const a = { one: 1 }

    describe('with static lifecycle', function () {
      beforeAll(function () {
        fount.register('a', function () {
          return a
        })
        fount.register('b', 2)
        fount.register('c', function (b) { return b + 1 })
        fount.register('line', ['a', 'b', 'c'], function (a, b, c) {
          return 'easy as ' + a.one + ', ' + b + ', ' + c + '!'
        })
      })

      it('should get function\'s dependencies', function () {
        expect(fount.get('line')).toBe('easy as 1, 2, 3!')
      })
    })

    describe('with initially unmet dependencies', function () {
      let calls = 0
      function delayed (a2, b2, c2) {
        calls++
        return a2 + b2 + c2
      }
      beforeAll(function () {
        fount.register('delayed', delayed)
      })

      it('should get to the function if called beforeEach dependencies are registered', async function () {
        const resolved = await fount.get('delayed')
        expect(resolved).toBe(delayed)
      })

      describe('after dependencies are registered', function () {
        beforeAll(function () {
          fount.register('a2', 1)
          fount.register('b2', 10)
          fount.register('c2', 100)
        })

        it('should get to function result', async function () {
          const resolved = await fount.get('delayed')
          expect(resolved).toBe(111)
        })

        it('should not call function after initial resolution', async function () {
          expect(await fount.get('delayed')).toBe(111)
          expect(calls).toBe(1)
        })
      })
    })

    describe('when modifying static dependency', function () {
      beforeAll(function () {
        a.one = 'DURP'
      })

      it('should get to original value', function () {
        expect(fount.get('line')).toBe('easy as 1, 2, 3!')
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

        return fount.get('getX', 'testScope')
      })

      it('should get correctly', function () {
        expect(fount.get('getX', 'testScope')).toBe(1)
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

        it('should get correctly', function () {
          expect(fount.get(['o', 'getX'])).toEqual({ o: { x: 1 }, getX: 1 })
        })
      })

      describe('in scope custom', function () {
        beforeAll(function () {
          obj.x = 10
        })

        it('should get indepedent results', function () {
          expect(fount.get(['o', 'getX'], 'custom')).toEqual({ o: { x: 10 }, getX: 10 })
        })
      })

      describe('back to default', function () {
        it('should get original scoped results', function () {
          expect(fount.get(['o', 'getX'])).toEqual({ o: { x: 1 }, getX: 1 })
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

        it('should get correctly', function () {
          expect(fount.get(['o2', 'getX2'])).toEqual({ o2: { x: 1 }, getX2: 1 })
        })
      })

      describe('after changing property', function () {
        it('should get to new result showing change', function () {
          obj.x = 10
          expect(fount.get(['o2', 'getX2'])).toEqual({
            o2: { x: 10 }, getX2: 10
          })
        })
      })
    })

    describe('when checking to see if key can be getd', function () {
      describe('with existing and missing dependencies', function () {
        beforeAll(function () {
          fount.register('met', 'true')
          fount.register('one.a', 1)
          fount('two').register('b', 2)
        })

        it('should correctly get a check across multiple containers', function () {
          expect(fount.canResolve(['one.a', 'two.b'])).toBe(true)
        })

        it('should get existing dependency', function () {
          expect(fount.canResolve('met')).toBe(true)
        })

        it('should not get missing dependency', function () {
          expect(fount.canResolve('unmet')).toBe(false)
        })

        it('should not get missing dependency in non-default container from NPM', function () {
          expect(fount.canResolve('special.when')).toBe(false)
        })
      })
    })

    describe('when resolving missing keys', function () {
      it('should throw meaningful error message', function () {
        expect(() => {
          fount.get(['lol', 'rofl'])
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

    it('should get correct values', function () {
      expect(fount.get(['three.a', 'three.b', 'four.c'], function (results) {
        return results
      })).toEqual({
        'three.a': 3,
        'three.b': 4,
        'four.c': 5
      })
    })
  })

  describe('when registering and resolving 10k of keys', () => {
    it('should register 10k keys in the same container in 250 ms', () => {
      const container = fount('new.sync')
      const time = Date.now()
      let i = 1
      while (i < 10000) {
        container.register(`${i}`, i)
        i += 1
      }
      const elapsed = Date.now() - time
      expect(elapsed).toBeLessThan(250)
    })

    it('should resolve 10k keys from the same container in 500 ms', () => {
      const container = fount('new.sync')
      const time = Date.now()
      let i = 1
      while (i < 10000) {
        expect(container.get(`${i}`)).toBe(i)
        i += 1
      }
      const elapsed = Date.now() - time
      expect(elapsed).toBeLessThan(500)
    })
  })

  afterEach(function () {
    fount.purgeAll()
  })
})
