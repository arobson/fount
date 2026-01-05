import { fount } from '../dist/index.js';
import './setup.ts';

describe('Deferred Resolution', function () {
  describe('when resolving an unregistered key', function () {
    it('should resolve after registration', async function () {
      const resolvePromise = fount().resolve('delayedValue');
      setTimeout(function () {
        fount.register('delayedValue', 42);
      }, 50);
      await expect(resolvePromise).resolves.toBe(42);
    });
  });

  describe('when resolving a key with dependencies', function () {
    it('should resolve with all dependencies satisfied', async function () {
      const resolvePromise = fount().resolve('complexValue');
      fount().register('dep1', 'Hello');
      fount().register('dep2', new Promise(resolve => {
        setTimeout(() => resolve('World'), 30);
      }));
      fount().registerFactory('complexValue', ['dep1', 'dep2'], function (d1, d2) {
        return d1 + ' ' + d2 + '!';
      });
      await expect(resolvePromise).resolves.toBe('Hello World!');
    });
  });

  describe('when resolving multiple keys', function () {
    it('should resolve all keys when they are registered', async function () {
      const resolvePromise = fount().resolveAll(['firstValue', 'secondValue']);
      setTimeout(function () {
        fount().register('firstValue', 1);
        fount().register('secondValue', 2);
      }, 50);
      await expect(resolvePromise).resolves.toEqual({
        firstValue: 1,
        secondValue: 2
      });
    });
  });

  describe('when injecting with unregistered dependencies', function () {
    it('should resolve with the injected values', async function () {
      const injectPromise = fount().inject(function (a, b) {
        return a + b;
      });
      fount().register('a', 10);
      fount().register('b', 15);
      await expect(injectPromise).resolves.toBe(25);
    });
  });

  describe('when resolving a dependency cascade', function () {
    it('should resolve when all dependencies are registered', async function () {
      const resolvePromise = fount().resolve('finalValue');
      fount().registerFactory('intermediateValue', ['baseValue'], function (base) {
        return base * 2;
      });
      fount().registerFactory('finalValue', ['intermediateValue'], function (intermediate) {
        return intermediate + 3;
      });
      setTimeout(function () {
        fount().register('baseValue', 7);
      }, 50);
      await expect(resolvePromise).resolves.toBe(17); // (7 * 2) + 3
    });
  });
});
