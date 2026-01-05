import { fount } from '../dist/index.js';
import './setup';

describe('Fount', function () {
  describe('Container', function () {
    describe('initial state', function () {
      it('should be empty', function () {
        expect(Array.from(fount.namespaces())).toEqual([]);
        expect(Array.from(fount.keys())).toEqual([]);
        expect(Array.from(fount.scopes())).toEqual([]);
      });
    });

    describe('after registrations', function () {
      it('should add and resolve container', async function () {
        fount('a').register('b', 'c');
        expect(fount.namespaces()).toEqual(['a']);
        expect(fount('a').keys()).toEqual(['b']);
        expect(fount.scopes()).toEqual([]);
        const resolved = await fount('a').resolve('b');
        expect(resolved).toEqual('c');
        expect(fount.scopes()).toEqual([]);
      });
    });

    describe('after scoped registrations', function () {
      it('should modify scopes and namespaces as expected', async function () {
        fount('a').register('d', 'e');

        let di = 0;

        fount('a').registerFactory('d', () => `e${++di}`);

        const resolvedD1 = await fount('a').resolve('d', 'f');
        const resolvedD2 = await fount('a').resolve('d', 'f2');
        const resolvedD3 = await fount('a').resolve('d', 'f');
        const resolvedD4 = await fount('a').resolve('d', 'f2');

        fount('a').purgeScope('f');
        fount('a').purgeScope('f2');
        const resolvedD5 = await fount('a').resolve('d', 'f');
        const resolvedD6 = await fount('a').resolve('d', 'f2');

        expect(Array.from(fount.namespaces())).toEqual(['a']);
        expect(resolvedD1).toEqual('e1');
        expect(resolvedD2).toEqual('e2');
        expect(resolvedD3).toEqual('e1');
        expect(resolvedD4).toEqual('e2');
        expect(resolvedD5).toEqual('e3');
        expect(resolvedD6).toEqual('e4');

        fount('a').purge();
        expect(Array.from(fount('a').keys())).toEqual([]);
        expect(Array.from(fount('a').scopes())).toEqual([]);

        fount.purgeAll();

        expect(Array.from(fount.namespaces())).toEqual([]);
        expect(fount.canResolve('a.b')).toEqual(false);
        expect(Array.from(fount.allKeys())).toEqual([]);
        expect(Array.from(fount('a').scopes())).toEqual([]);
      });
    });
  });
});
