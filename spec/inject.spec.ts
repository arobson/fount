/* eslint camelcase: 0 */
import { fount } from '../dist/index.js';
import './setup';

describe('Injecting', function () {
  const aObj = { value: 1 };
  const b = Promise.resolve(2);
  const c = function (a, b) {
    return a.value + b;
  };
  const dObj = { value: 5 };
  /* eslint-disable no-unused-vars */
  const d = function () {
    return dObj;
  };
  /* eslint-enable no-unused-vars */
  const e = function (c, d) {
    return c * d.value;
  };

  beforeEach(function () {
    fount().register('aStatic', aObj);
    fount().register('bStatic', b);
    fount().registerFactory('cStatic', ['aStatic', 'bStatic'], c);
    fount().register('dStatic', dObj);
    fount().registerFactory('eStatic', ['cStatic', 'dStatic'], e);

    fount().register('aScoped', aObj);
    fount().register('bScoped', b);
    fount().registerFactory('cScoped', ['aScoped', 'bScoped'], c);
    fount().register('dScoped', dObj);
    fount().registerFactory('eScoped', ['cScoped', 'dScoped'], e);

    fount().register('aFactory', aObj);
    fount().register('bFactory', b);
    fount().registerFactory('cFactory', ['aFactory', 'bFactory'], c);
    fount().register('dFactory', dObj);
    fount().registerFactory('eFactory', ['cFactory', 'dFactory'], e);
  });

  it('should resolve correctly', function () {
    aObj.value = 1;
    dObj.value = 5;
    const result = fount().resolve('eScoped', 'eScope');
    expect(result).resolves.toEqual(15);
  });

  it('should produce an independent result', function () {
    aObj.value = 2;
    dObj.value = 10;
    const result = fount().resolve('eScoped');
    expect(result).resolves.toEqual(40);
  });

  it('should produce original scoped result', function () {
    const result = fount.resolve('eScoped', 'eScope');
    expect(result).resolves.toEqual(15);
  });

  it('should correctly inject dependencies', function () {
    fount().register('doggie.question', 'Who\'s a good boy?');
    fount().register('owner.praise', 'YOU are!');
    const result = fount.inject(['doggie.question', 'owner.praise'], function (dq, op) {
      return dq + ' ' + op;
    });
    expect(result).resolves.toEqual("Who's a good boy? YOU are!");
  });

  it('should correctly inject dependencies', function () {
    fount().register('one.two.three', 123);
    fount().register('one.two.five', 125);
    const result = fount.inject(['one.two.three', 'one.two.five'], function (x, y) {
      return x + y;
    });
    expect(result).resolves.toEqual(248);
  });

  it('should resolve correclty', function () {
    aObj.value = 1;
    dObj.value = 5;
    const result = fount.inject(['eFactory'], function (e) {
      return e;
    });
    expect(result).resolves.toEqual(15);
  });

  it('should resolve to reflect changes in dependencies', function () {
    aObj.value = 2;
    dObj.value = 5;
    const result = fount.inject(['eFactory'], function (e) {
      return e;
    });
    expect(result).resolves.toEqual(20);
  });

  it('should resolve to correct values', async function () {
    fount.register('three.a', 3);
    fount('three').register('b', 4);
    fount.register('four.c', 5);
    const resolved = await fount.inject(['three.a', 'three.b', 'four.c'], function (x, y, z) {
      return x + y + z;
    });
    expect(resolved).toEqual(12);
  });

  it('should return array of correct values', function () {
    fount.purgeAll();
    fount.register('one', 1);
    fount().registerFactory('two', function () {
      return 2;
    });
    fount.register('three', Promise.resolve(3));
    const results = fount.inject(function (one, two, three) {
      return [one, two, three];
    });
    expect(results).resolves.toEqual([1, 2, 3]);
  });

  it('should resolve correct values', async function () {
    fount.register('three.a', 3);
    fount('three').register('b', 4);
    fount('three').register('c', 4.5);
    fount.register('four.c', 5);

    const resolved = fount.inject(function (three_a, three_b, four_c) {
      return three_a + three_b + four_c;
    });
    expect(resolved).resolves.toEqual(12);
  });
});
