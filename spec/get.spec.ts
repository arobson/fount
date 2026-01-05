import { fount } from '../dist/index.js';
import './setup';

describe('Get', function () {
  describe('with dependencies', function () {
    beforeEach(function () {
      fount().register('an value!', 'ohhai');
    });

    it('should get correctly', function () {
      expect(fount().get('an value!')).toBe('ohhai');
    });
  });

  describe('when resolving sinon.stub', function () {
    const stub = sinon.stub();
    let result;

    beforeEach(function () {
      fount().register('aStub', stub);
      return fount().inject(function (aStub) {
        result = aStub;
      });
    });

    it('should get the stub as a function', function () {
      expect(result).toBe(stub);
    });
  });

  describe('when resolving a function with unresolvable dependencies', function () {
    const fn = function (x, y, z) {
      return x + y + z;
    };
    let result;
    beforeEach(function () {
      fount().register('unresolvable', fn);
      return fount().inject(function (unresolvable) {
        result = unresolvable(1, 2, 3);
      });
    });

    it('should get the stub as a function', function () {
      expect(result).toBe(6);
    });
  });

  describe('when resolving functions', function () {
    describe('without dependencies', function () {
      describe('when registered normally', function () {
        beforeEach(function () {
          fount().registerFactory('simpleFn', function () {
            return 'hello, world!';
          });
        });

        it('should get the function\'s result', function () {
          expect(fount().get('simpleFn')).toBe('hello, world!');
        });
      });

      describe('when registered as a value', function () {
        beforeEach(function () {
          fount().register('simpleFn2', function () {
            return 'hello, world!';
          });
        });

        it('should get to the function', function () {
          const fn = fount().get('simpleFn2');
          expect(fn()).toBe('hello, world!');
        });
      });
    });

    describe('with dependency on a list', function () {
      beforeEach(function () {
        fount().register('simpleList', [1, 2, 3]);
      });

      it('should get to the list', function () {
        expect(fount().get('simpleList')).toEqual([1, 2, 3]);
      });
    });

    const a = { one: 1 };

    describe('with static lifecycle', function () {
      beforeEach(function () {
        fount().registerFactory('a', function () {
          return a;
        });
        fount().register('b', 2);
        fount().registerFactory('c', function (b) { return b + 1; });
        fount().registerFactory('line', ['a', 'b', 'c'], function (a, b, c) {
          return 'easy as ' + a.one + ', ' + b + ', ' + c + '!';
        });
      });

      it('should get function\'s dependencies', function () {
        expect(fount().get('line')).toBe('easy as 1, 2, 3!');
      });
    });

    describe('with initially unmet dependencies', function () {
      let calls = 0;
      function delayed (a2, b2, c2) {
        calls++;
        return a2 + b2 + c2;
      }
      beforeEach(function () {
        fount().registerFactory('delayed', delayed, 'scoped');
      });

      it('should get an error if called beforeEach dependencies are registered', async function () {
        expect(() => fount().get('delayed'))
          .toThrow('Fount could not resolve the following dependencies: default.a2, default.b2, default.c2');
      });

      describe('after dependencies are registered', function () {
        beforeEach(function () {
          fount().register('a2', 1);
          fount().register('b2', 10);
          fount().register('c2', 100);
        });

        it('should get function result and not call additional times due to scope', async function () {
          const resolved = await fount().get('delayed', 'test');
          expect(resolved).toBe(111);
          expect(await fount.get('delayed', 'test')).toBe(111);
          expect(calls).toBe(1);
        });
      });
    });

    describe('with multiple calls to a scopes', function () {
      const obj = { x: 1 };
      beforeEach(function () {
        fount().registerFactory('o', function () {
          return obj;
        }, 'scoped');

        fount().registerFactory('getX', function (o) {
          return o.x;
        }, 'scoped');

        return fount().get('getX', 'testScope');
      });

      it('should get correctly', function () {
        expect(fount().get('getX', 'testScope')).toBe(1);
      });
    });

    describe('with multiple scopes', function () {
      const obj = { x: 1 };
      beforeEach(function () {
        fount().registerFactory('o', function () {
          return obj;
        });

        fount().registerFactory('getX', ['o'], function (o) {
          return o.x;
        });
      });

      it('should get correct results for scoped and unscoped calls', function () {
        expect(fount().getAll(['o', 'getX'], 'custom')).toEqual({ o: { x: 1 }, getX: 1 });
        obj.x = 10;
        expect(fount().getAll(['o', 'getX'])).toEqual({ o: { x: 10 }, getX: 10 });
        expect(fount().getAll(['o', 'getX'], 'custom')).toEqual({ o: { x: 1 }, getX: 1 });
      });
    });

    describe('with factory lifecycle', function () {
      const obj = { x: 1 };
      describe('in scope default', function () {
        beforeEach(function () {
          fount().registerFactory('o2', function () {
            return obj;
          });
          fount().registerFactory('getX2', ['o2'], function (o) {
            return o.x;
          });
        });

        it('should get correctly', function () {
          expect(fount().getAll(['o2', 'getX2'])).toEqual({ o2: { x: 1 }, getX2: 1 });
        });
      });

      describe('after changing property', function () {
        beforeEach(function () {
          fount().registerFactory('o2', function () {
            return obj;
          });
          fount().registerFactory('getX2', ['o2'], function (o) {
            return o.x;
          });
        });

        it('should get to new result showing change', function () {
          obj.x = 10;
          expect(fount().getAll(['o2', 'getX2'])).toEqual({
            o2: { x: 10 }, getX2: 10
          });
        });
      });
    });

    describe('when checking to see if key can be getd', function () {
      describe('with existing and missing dependencies', function () {
        beforeEach(function () {
          fount().register('met', 'true');
          fount.register('one.a', 1);
          fount('two').register('b', 2);
        });

        it('should correctly get a check across multiple containers', function () {
          expect(fount.canResolve(['one.a', 'two.b'])).toBe(true);
        });

        it('should get existing dependency', function () {
          expect(fount().canResolve('met')).toBe(true);
        });

        it('should not get missing dependency', function () {
          expect(fount().canResolve('unmet')).toBe(false);
        });

        it('should not get missing dependency in non-default container from NPM', function () {
          expect(fount.canResolve('special.when')).toBe(false);
        });
      });
    });

    describe('when resolving missing keys', function () {
      it('should throw meaningful error message', function () {
        expect(() => {
          fount().get(['lol', 'rofl']);
        }).toThrow("Fount could not resolve dependencies for key 'lol,rofl' in container 'default'");
      });
    });
  });

  describe('when resolving across multiple containers', function () {
    beforeEach(function () {
      fount.register('three.a', 3);
      fount('three').register('b', 4);
      fount('three').register('c', 4.5);
      fount.register('four.c', 5);
    });

    it('should get correct values', function () {
      expect(fount().getAll(['three.a', 'three.b', 'four.c'])).toEqual({
        'three.a': 3,
        'three.b': 4,
        'four.c': 5
      });
    });
  });

  describe('when registering and resolving 10k of keys', () => {
    let registrationElapsed = 0;
    beforeAll(() => {
      const container = fount('new.sync');
      const time = Date.now();
      let i = 1;
      while (i < 10000) {
        container.register(`${i}`, i);
        i += 1;
      }
      registrationElapsed = Date.now() - time;
    });

    it('should resolve 10k keys from the same container in 500 ms', () => {
      expect(registrationElapsed).toBeLessThan(250);
      const container = fount('new.sync');
      const time = Date.now();
      let i = 1;
      while (i < 10000) {
        expect(container.get(`${i}`)).toBe(i);
        i += 1;
      }
      const elapsed = Date.now() - time;
      expect(elapsed).toBeLessThan(500);
    });
  });

  afterEach(function () {
    fount.purgeAll();
  });
});
