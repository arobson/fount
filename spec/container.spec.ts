import { fount } from '../dist/index.js';
import './setup';

describe('Custom Containers', function () {
  describe('when resolving values', function () {
    let results;
    beforeEach(function () {
      fount().register('x', 50);
      fount('one').register('x', 100);
      fount('two').register('x', 200);

      return Promise.all([
        fount.resolve('x'),
        fount('one').resolve('x'),
        fount('two').resolve('x')
      ]).then(function (value) {
        results = value;
      });
    });

    it('should resolve all correctly', function () {
      expect(results).toEqual([50, 100, 200]);
    });
  });

  describe('when resolving a list across containers', function () {
    let results;
    beforeEach(function () {
      fount.purgeAll();
      fount.register('x', 50);
      fount('one').register('x', 100);
      fount('two').register('x', 200);
      return fount.resolveAll(['x', 'one.x', 'two.x'])
        .then(function (value) {
          results = value;
        });
    });

    it('should resolve using namespaces correctly', function () {
      expect(results).toEqual({ x: 50, 'one.x': 100, 'two.x': 200 });
    });
  });

  describe('when requesting key list', function () {
    it('should return the list of keys', function () {
      fount({ three: { 'sub.x': 1 } });
      expect(fount('one').keys()).toEqual(['x']);
      expect(fount('two').keys()).toEqual(['x']);
      expect(fount.allKeys()).toEqual(['x', 'one.x', 'two.x', 'three.sub.x']);
    });
  });

  describe('when requesting a container list', function () {
    it('should return a list of containers', function () {
      expect(fount.namespaces()).toEqual(['default', 'one', 'two', 'three.sub']);
    });
  });

  describe('when checking for missing keys', function () {
    beforeEach(function () {
      try { fount.get('a.missing', 'key'); } catch (e) {}
      fount.canResolve('another.bogus.key');
    });

    it('should not create empty containers', function () {
      expect(fount.namespaces()).toEqual(['default', 'one', 'two', 'three.sub']);
    });
  });

  describe('when purging a container', function () {
    beforeEach(function () {
      fount.purge('one');
    });

    it('should remove container', function () {
      expect(fount.namespaces()).toEqual(['default', 'two', 'three.sub']);
    });

    it('no longer report container keys resolvable', function () {
      expect(fount.canResolve('one.x')).toBe(false);
    });
  });
});
