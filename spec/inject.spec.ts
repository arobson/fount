/* eslint camelcase: 0 */
import './setup'
import fount from '../dist/index.js'

describe('Injecting', function () {
  let aObj = { value: 1 }
  let b = new Promise((resolve) => {
    resolve(2)
  })
  let c = function (a, b) {
    return a.value + b
  }
  let dObj = { value: 5 }
  /* eslint-disable no-unused-vars */
  let d = function () {
    return dObj
  }
  /* eslint-enable no-unused-vars */
  let e = function (c, d) {
    return c * d.value
  }

  beforeAll(function () {
    aObj = { value: 1 }
    b = new Promise((resolve) => {
      resolve(2)
    })
    c = function (a, b) {
      return a.value + b
    }
    dObj = { value: 5 }
    /* eslint-disable no-unused-vars */
    d = function () {
      return dObj
    }
    /* eslint-enable no-unused-vars */
    e = function (c, d) {
      return c * d.value
    }

    fount.purgeAll()

    fount.register('aStatic', aObj)
    fount.register('bStatic', b)
    fount.register('cStatic', ['aStatic', 'bStatic'], c)
    fount.register('dStatic', dObj)
    fount.register('eStatic', ['cStatic', 'dStatic'], e)

    fount.register('aScoped', aObj, 'scoped')
    fount.register('bScoped', b, 'scoped')
    fount.register('cScoped', ['aScoped', 'bScoped'], c, 'scoped')
    fount.register('dScoped', dObj, 'scoped')
    fount.register('eScoped', ['cScoped', 'dScoped'], e, 'scoped')

    fount.register('aFactory', aObj, 'factory')
    fount.register('bFactory', b, 'factory')
    fount.register('cFactory', ['aFactory', 'bFactory'], c, 'factory')
    fount.register('dFactory', dObj, 'factory')
    fount.register('eFactory', ['cFactory', 'dFactory'], e, 'factory')
  })

  describe('with static dependencies', function () {
    describe('when resolving', function () {
      let result
      beforeAll(function () {
        return fount.inject(['eStatic'], function (e) {
          result = e
        })
      })

      it('should resolve to 15', function () {
        expect(result).toBe(15)
      })
    })

    describe('after changing a dependency', function () {
      let result
      beforeAll(function () {
        aObj.value = 2
        dObj.value = 10
        return fount.inject(['eStatic'], function (e) {
          result = e
        })
      })

      it('should not change', function () {
        expect(result).toBe(15)
      })
    })
  })

  describe('with scoped dependencies', function () {
    describe('when injecting from default scope', function () {
      let result
      beforeAll(function () {
        aObj.value = 1
        dObj.value = 5
        return fount.inject(['eScoped'], function (e) {
          result = e
        })
      })

      it('should resolve correctly', function () {
        expect(result).toBe(15)
      })
    })

    describe('when injecting from custom scope', function () {
      let result
      beforeAll(function () {
        aObj.value = 2
        dObj.value = 10
        return fount.inject(['eScoped'], function (e) {
          result = e
        }, 'custom')
      })

      it('should produce an independent result', function () {
        expect(result).toBe(40)
      })
    })

    describe('when injecting from default scope after change', function () {
      let result
      beforeAll(function () {
        return fount.inject(['eScoped'], function (e) {
          result = e
        })
      })

      it('should produce original scoped result', function () {
        expect(result).toBe(15)
      })
    })

    describe('when injecting from more than one container', function () {
      let result
      beforeAll(function () {
        fount.register('doggie.question', 'Who\'s a good boy?')
        fount.register('owner.praise', 'YOU are!')
        return fount.inject(['doggie.question', 'owner.praise'], function (dq, op) {
          result = dq + ' ' + op
        })
      })

      it('should correctly inject dependencies', function () {
        expect(result).toBe('Who\'s a good boy? YOU are!')
      })
    })

    describe('when injecting from complex namespaces', function () {
      let result
      beforeAll(function () {
        fount.register('one.two.three', 123)
        fount.register('one.two.five', 125)
        return fount.inject(['one.two.three', 'one.two.five'], function (x, y) {
          result = x + y
        })
      })

      it('should correctly inject dependencies', function () {
        expect(result).toBe(248)
      })
    })
  })

  describe('with factory dependencies', function () {
    describe('when injecting factory', function () {
      let result
      beforeAll(function () {
        aObj.value = 1
        dObj.value = 5
        return fount.inject(['eFactory'], function (e) {
          result = e
        })
      })

      it('should resolve correclty', function () {
        expect(result).toBe(15)
      })
    })

    describe('when injecting factory', function () {
      let result
      beforeAll(function () {
        aObj.value = 2
        dObj.value = 5
        return fount.inject(['eFactory'], function (e) {
          result = e
        })
      })

      it('should resolve to reflect changes in dependencies', function () {
        expect(result).toBe(20)
      })
    })

    describe('when injecting from multiple containers', function () {
      beforeAll(function () {
        fount.register('three.a', 3)
        fount('three').register('b', 4)
        fount.register('four.c', 5)
      })

      it('should resolve to correct values', async function () {
        const resolved = await fount.inject(['three.a', 'three.b', 'four.c'], function (x, y, z) {
          return x + y + z
        })
        expect(resolved).toEqual(12)
      })
    })
  })

  describe('when injecting without dependency array', function () {
    beforeAll(function () {
      fount.purgeAll()
      fount.register('one', 1)
      fount.register('two', function () {
        return 2
      })
      fount.register('three', Promise.resolve(3))
    })

    describe('with a dependency of each type', function () {
      let results
      beforeAll(function () {
        return fount.inject(function (one, two, three) {
          results = [one, two, three]
        })
      })

      it('should return array of correct values', function () {
        expect(results).toEqual([1, 2, 3])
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
        const resolved = await fount.inject(function (three_a, three_b, four_c) {
          return three_a + three_b + four_c
        })
        expect(resolved).toEqual(12)
      })
    })
  })
})
