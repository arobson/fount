import fauxdash from 'fauxdash';
import { fount } from '../dist/index.js';
import './setup.ts';

describe('npm Dependencies', function () {
  it('should successfully register as static', async function () {
    fount.registerModule('fauxdash');
    const resolved = await fount().resolve('fauxdash');
    expect(resolved).toBe(fauxdash);
  });

  it('should provide a meaningful error', function () {
    expect(() => {
      return fount.resolve('wascally');
    }).rejects.toEqual(new Error("Fount could not resolve the following dependencies: default.wascally for key 'wascally' in container 'default'"));
  });

  it('should successfully register as factory', async function () {
    fount.registerModule('node-flakes');
    const resolved = await fount.resolve('node-flakes');
    expect(resolved).toBe(require('node-flakes'));
  });
});
