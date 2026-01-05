import { default as _ } from 'fauxdash';
import sinon from 'sinon';

// eslint-disable-next-line no-undef
const globalAny = global as typeof globalThis & {
  _: any
  sinon: any
  describe: any
  it: any
  beforeEach: any
  beforeAll: any
};

globalAny._ = _;
globalAny.sinon = sinon;

// const parent = findParent(module)
// try {
//   parent.paths.push(path.join(process.cwd(), 'node_modules'))
// } catch (e) {
//   console.log(parent)
//   console.log(e)
// }
