import './setup'
import fount from '../dist/index.js'
const fauxdash = require('fauxdash')

describe('npm Dependencies', function () {
  describe('when require cache has dependency', function () {
    describe('with static dependency', function () {
      beforeAll(function () {
        fount.registerModule('fauxdash')
      })

      it('should successfully register as static', async function () {
        const resolved = await fount.resolve('fauxdash')
        expect(resolved).toBe(fauxdash)
      })
    })
    describe('with missing library', function () {
      it('should provide a meaningful error', function () {
        expect(() => {
          fount.resolve('wascally')
        }).toThrow('Fount could not resolve the following dependencies: wascally')
      })
    })
  })

  describe('when require cache does not have dependency', function () {
    describe('with factory dependency', function () {
      beforeAll(function () {
        fount.registerModule('node-flakes')
      })

      it('should successfully register as factory', async function () {
        const resolved = await fount.resolve('node-flakes')
        expect(resolved).toBe(require('node-flakes'))
      })
    })
    describe('with missing library', function () {
      it('should provide a meaningful error', function () {
        expect(() => {
          fount.resolve('wascally')
        }).toThrow('Fount could not resolve the following dependencies: wascally')
      })
    })
  })
})
