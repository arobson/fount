import { fount } from '../dist/index.js';
import './setup.ts';

describe('Resolving', function () {
  describe('without dependencies', function () {
    beforeEach(function () {
      fount.register('an value!', 'ohhai');
    });

    it('should resolve correctly', async function () {
      expect(await fount.resolve('an value!')).toBe('ohhai');
    });
  });

  describe('when resolving sinon.stub', function () {
    const stub = sinon.stub();
    let result;

    beforeEach(function () {
      fount.register('aStub', stub);
      return fount.inject(function (aStub) {
        result = aStub;
      });
    });

    it('should resolve the stub as a function', function () {
      expect(result).toBe(stub);
    });
  });

  describe('when resolving a function registered as a value', function () {
    const fn = function (x, y, z) {
      return x + y + z;
    };
    let result;
    beforeEach(function () {
      fount.register('unresolvable', fn);
      return fount.inject(function (unresolvable) {
        result = unresolvable(1, 2, 3);
      });
    });

    it('should resolve the stub as a function', function () {
      expect(result).toBe(6);
    });
  });

  describe('when resolving functions with dependency on a list', function () {
    const a = { one: 1 };
    beforeEach(function () {
      fount().registerFactory('a', function () {
        return a;
      });
      fount().register('b', 2);
      fount().register('c', new Promise(resolve => resolve(3)));
      fount().registerFactory('line', ['a', 'b', 'c'], function (a, b, c) {
        return 'easy as ' + a.one + ', ' + b + ', ' + c + '!';
      });
    });

    it('should resolve function\'s dependencies', async function () {
      const resolved = await fount().resolve('line');
      expect(resolved).toBe('easy as 1, 2, 3!');
    });
  });

  describe('with initially unmet dependencies', function () {
    let calls = 0;
    function delayed (a2, b2, c2 = 1) {
      calls++;
      return a2 + b2 + c2;
    }

    it('should not show as resolvable', async function () {
      fount('unmet').registerFactory('delayed', ['unmet.a2', 'unmet.b2', 'unmet.c2'], delayed);
      expect(fount('unmet').canResolve('delayed')).toEqual(false);
    });

    it('should resolve to function result after dependencies are registered', async function () {
      fount('unmet').registerFactory('delayed', ['unmet.a2', 'unmet.b2', 'unmet.c2'], delayed);
      fount('unmet').register('a2', 1);
      fount('unmet').register('b2', 10);
      fount('unmet').register('c2', 100);
      const resolved = await fount('unmet').resolve('delayed', 'aScope');
      expect(resolved).toBe(111);

      await fount('unmet').resolve('delayed', 'aScope');
      await fount('unmet').resolve('delayed', 'aScope');
      await fount('unmet').resolve('delayed', 'aScope');
      expect(calls).toBe(1);
    });
  });

  describe('when modifying dependency property after scoped call', function () {
    const a = { one: '1' };
    beforeEach(async function () {
      fount().registerFactory('a', function () {
        return a;
      });
      fount().register('b', 2);
      fount().register('c', new Promise(resolve => resolve(3)));
      fount().registerFactory('line', ['a', 'b', 'c'], function (a, b, c) {
        return 'easy as ' + a.one + ', ' + b + ', ' + c + '!';
      });
      await fount().resolve('line', 'static');
      a.one = 'DURP';
    });

    it('should resolve to original value', async function () {
      const resolved = await fount().resolve('line', 'static');
      expect(resolved).toBe('easy as 1, 2, 3!');
    });
  });

  describe('with multiple calls to a scopes', function () {
    const obj = { x: 1 };
    beforeEach(function () {
      fount().registerFactory('o', function () {
        return obj;
      });

      fount().registerFactory('getX', function (o) {
        return o.x;
      });

      return fount().resolve('getX', 'testScope');
    });

    it('should resolve correctly', async function () {
      const resolved = await fount().resolve('getX', 'testScope');
      expect(resolved).toBe(1);
    });
  });

  describe('with multiple scopes', function () {
    const obj = { x: 1 };
    describe('in scope default', function () {
      beforeEach(function () {
        fount().registerFactory('o', function () {
          return obj;
        }, 'scoped');

        fount().registerFactory('getX', ['o'], function (o) {
          return o.x;
        }, 'scoped');
      });

      it('should resolve correctly', async function () {
        const resolved = await fount().resolveAll(['o', 'getX']);
        expect(resolved).toEqual({ o: { x: 1 }, getX: 1 });
      });
    });

    describe('in scope custom', function () {
      beforeEach(async function () {
        fount().registerFactory('o', function () {
          return obj;
        });

        fount().registerFactory('getX', ['o'], function (o) {
          return o.x;
        });

        await fount().resolveAll(['o', 'getX']);
        obj.x = 10;
      });

      it('should resolve indepedent results', async function () {
        const resolved = await fount().resolveAll(['o', 'getX'], 'custom');
        expect(resolved).toEqual({ o: { x: 10 }, getX: 10 });
      });
    });

    describe('back to default', function () {
      beforeEach(async function () {
        obj.x = 1;
        fount().registerFactory('o', function () {
          return obj;
        });

        fount().registerFactory('getX', ['o'], function (o) {
          return o.x;
        });

        await fount().resolveAll(['o', 'getX'], 'original');
        obj.x = 10;
      });

      it('should resolve original scoped results', async function () {
        const scoped = await fount().resolveAll(['o', 'getX'], 'custom');
        expect(scoped).toEqual({ o: { x: 10 }, getX: 10 });
        const resolved = await fount().resolveAll(['o', 'getX'], 'original');
        expect(resolved).toEqual({ o: { x: 1 }, getX: 1 });
      });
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

      it('should resolve correctly', async function () {
        const resolved = await fount().resolveAll(['o2', 'getX2']);
        expect(resolved).toEqual({ o2: { x: 1 }, getX2: 1 });
      });
    });

    describe('after changing property', function () {
      beforeEach(async function () {
        fount().registerFactory('o2', function () {
          return obj;
        });
        fount().registerFactory('getX2', ['o2'], function (o) {
          return o.x;
        });
        await fount().resolveAll(['o2', 'getX2']);
        obj.x = 10;
      });

      it('should resolve to new result showing change', async function () {
        const resolved = await fount().resolveAll(['o2', 'getX2']);
        expect(resolved).toEqual({
          o2: { x: 10 }, getX2: 10
        });
      });
    });
  });

  describe('when checking to see if key can be resolved', function () {
    describe('with existing and missing dependencies', function () {
      beforeEach(function () {
        fount().register('met', 'true');
        fount().register('one.a', 1);
        fount('two').register('b', 2);
      });

      it('should correctly resolve a check across multiple containers', function () {
        expect(fount().canResolve(['one.a', 'two.b'])).toBe(true);
      });

      it('should resolve existing dependency', function () {
        expect(fount().canResolve('met')).toBe(true);
      });

      it('should not resolve missing dependency', function () {
        expect(fount().canResolve('unmet')).toBe(false);
      });

      it('should not resolve missing dependency in non-default container from npm', function () {
        expect(fount().canResolve('special.when')).toBe(false);
      });
    });
  });

  describe('when resolving missing keys', function () {
    it('should wait for keys to be registered', async function () {
      const resolvePromise = fount().resolveAll(['lol', 'rofl']);
      setTimeout(function () {
        fount().register('lol', 'laughing');
        fount().register('rofl', 'rolling');
      }, 50);
      await expect(resolvePromise).resolves.toEqual({
        lol: 'laughing',
        rofl: 'rolling'
      });
    });
  });

  describe('when resolving across multiple containers', function () {
    beforeEach(function () {
      fount().register('three.a', 3);
      fount('three').register('b', 4);
      fount('three').register('c', 4.5);
      fount().register('four.c', 5);
    });

    it('should resolve correct values', async function () {
      const resolved = await fount().resolveAll(['three.a', 'three.b', 'four.c']);
      expect(resolved).toEqual({
        'three.a': 3,
        'three.b': 4,
        'four.c': 5
      });
    });
  });

  describe('when registering and resolving 10k of keys', function () {
    let registerElapsed: number;
    let resolveElapsed: number;
    beforeAll(async function () {
      const container = fount('new.sync');
      let time = Date.now();
      let i = 1;
      while (i < 10000) {
        container.register(`${i}`, Promise.resolve(i));
        i += 1;
      }
      registerElapsed = Date.now() - time;

      time = Date.now();
      const promises = [];
      i = 1;
      while (i < 10000) {
        promises.push(await container.resolve(`${i}`));
        i += 1;
      }
      resolveElapsed = Date.now() - time;
    });

    it('should register 10k keys in the same container in 200 ms', function () {
      expect(registerElapsed).toBeLessThan(200);
    });

    it('should resolve 10k keys from the same container in 500 ms', function () {
      expect(resolveElapsed).toBeLessThan(500);
    });
  });

  afterEach(function () {
    fount.purgeAll();
  });
});
