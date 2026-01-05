import fauxdash from 'fauxdash';
import { fount } from '../dist/index.js';
import { createRequire } from 'module';
import './setup.ts';

const require = createRequire(import.meta.url);

describe('npm Dependencies', function () {
  it('should successfully register as static', async function () {
    fount.registerModule('fauxdash');
    const resolved = await fount().resolve('fauxdash');
    expect(resolved).toBe(fauxdash);
  });

  it('should report unregistered module as not resolvable', function () {
    expect(fount.canResolve('wascally')).toBe(false);
  });

  it('should successfully register as factory', async function () {
    fount.registerModule('node-flakes');
    const resolved = await fount.resolve('node-flakes');
    expect(resolved).toBe(require('node-flakes'));
  });
});
