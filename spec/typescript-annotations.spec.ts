/* eslint camelcase: 0 */
import { fount } from '../dist/index.js';
import './setup';

describe('TypeScript Type Annotations', function () {
  beforeEach(function () {
    fount.purgeAll();
  });

  describe('Invoke with type annotations', function () {
    it('should extract dependencies from function with simple type annotations', function () {
      fount.register('userName', 'Alice');
      fount.register('userAge', 30);

      const result = fount.invoke(function (userName: string, userAge: number) {
        return `${userName} is ${userAge} years old`;
      });

      expect(result).toEqual('Alice is 30 years old');
    });

    it('should work with complex type annotations', function () {
      interface User {
        name: string;
        age: number;
      }

      fount.register('currentUser', { name: 'Bob', age: 25 });
      fount.register('prefix', 'User:');

      const result = fount.invoke(function (currentUser: User, prefix: string) {
        return `${prefix} ${currentUser.name}`;
      });

      expect(result).toEqual('User: Bob');
    });

    it('should work with union types', function () {
      fount.register('value', 42);
      fount.register('defaultValue', 0);

      const result = fount.invoke(function (value: number | string, defaultValue: number) {
        return typeof value === 'number' ? value + defaultValue : defaultValue;
      });

      expect(result).toEqual(42);
    });

    it('should work with array type annotations', function () {
      fount.register('items', [1, 2, 3]);
      fount.register('multiplier', 2);

      const result = fount.invoke(function (items: number[], multiplier: number) {
        return items.map(x => x * multiplier);
      });

      expect(result).toEqual([2, 4, 6]);
    });

    it('should work with generic type annotations', function () {
      fount.register('data', { id: 1, value: 'test' });
      fount.register('key', 'value');

      const result = fount.invoke(function (data: Record<string, any>, key: string) {
        return data[key];
      });

      expect(result).toEqual('test');
    });

    it('should work with optional parameters when using explicit dependency array', function () {
      fount.register('required', 'hello');

      // Optional parameters require explicit dependency array to avoid being treated as required
      const result = fount.invoke(['required'], function (required: string, optional?: string) {
        return optional ? `${required} ${optional}` : required;
      });

      expect(result).toEqual('hello');
    });

    it('should work with default parameter values when using explicit dependency array', function () {
      fount.register('base', 10);

      // Default parameters require explicit dependency array to avoid being treated as required
      const result = fount.invoke(['base'], function (base: number, multiplier: number = 2) {
        return base * multiplier;
      });

      expect(result).toEqual(20);
    });

    it('should work with namespaced dependencies and type annotations', function () {
      fount.register('config.apiUrl', 'https://api.example.com');
      fount.register('config.timeout', 5000);

      const result = fount.invoke(function (config_apiUrl: string, config_timeout: number) {
        return { url: config_apiUrl, timeout: config_timeout };
      });

      expect(result).toEqual({ url: 'https://api.example.com', timeout: 5000 });
    });

    it('should work with explicit dependency array and type annotations', function () {
      fount.register('x', 5);
      fount.register('y', 10);

      const result = fount.invoke(['x', 'y'], function (a: number, b: number) {
        return a + b;
      });

      expect(result).toEqual(15);
    });

    it('should work with readonly type annotations', function () {
      fount.register('values', [1, 2, 3] as const);

      const result = fount.invoke(function (values: readonly number[]) {
        return values.reduce((sum, v) => sum + v, 0);
      });

      expect(result).toEqual(6);
    });

    it('should work with tuple type annotations', function () {
      fount.register('coordinates', [10, 20]);

      const result = fount.invoke(function (coordinates: [number, number]) {
        return `x: ${coordinates[0]}, y: ${coordinates[1]}`;
      });

      expect(result).toEqual('x: 10, y: 20');
    });
  });

  describe('Inject with type annotations', function () {
    it('should extract dependencies from async function with type annotations', async function () {
      fount.register('firstName', Promise.resolve('John'));
      fount.register('lastName', Promise.resolve('Doe'));

      const result = await fount.inject(function (firstName: string, lastName: string) {
        return `${firstName} ${lastName}`;
      });

      expect(result).toEqual('John Doe');
    });

    it('should work with complex async type annotations', async function () {
      interface Config {
        baseUrl: string;
        port: number;
      }

      fount.register('serverConfig', Promise.resolve({ baseUrl: 'localhost', port: 3000 }));
      fount.register('protocol', Promise.resolve('http'));

      const result = await fount.inject(function (serverConfig: Config, protocol: string) {
        return `${protocol}://${serverConfig.baseUrl}:${serverConfig.port}`;
      });

      expect(result).toEqual('http://localhost:3000');
    });

    it('should work with Promise type annotations', async function () {
      fount.register('asyncValue', Promise.resolve(42));
      fount.register('syncValue', 8);

      const result = await fount.inject(function (asyncValue: number, syncValue: number) {
        return asyncValue + syncValue;
      });

      expect(result).toEqual(50);
    });

    it('should work with explicit dependency array and async type annotations', async function () {
      fount.register('num1', Promise.resolve(100));
      fount.register('num2', Promise.resolve(200));

      const result = await fount.inject(['num1', 'num2'], function (a: number, b: number) {
        return a * b;
      });

      expect(result).toEqual(20000);
    });

    it('should work with namespaced async dependencies and type annotations', async function () {
      fount.register('db.host', Promise.resolve('localhost'));
      fount.register('db.port', Promise.resolve(5432));
      fount.register('db.name', Promise.resolve('testdb'));

      const result = await fount.inject(function (db_host: string, db_port: number, db_name: string) {
        return `postgresql://${db_host}:${db_port}/${db_name}`;
      });

      expect(result).toEqual('postgresql://localhost:5432/testdb');
    });

    it('should work with factory functions and type annotations', async function () {
      fount.registerFactory('counter', function (start: number = 0) {
        return start;
      });
      fount.register('start', Promise.resolve(10));

      const result = await fount.inject(function (counter: number) {
        return counter + 5;
      });

      expect(result).toEqual(15);
    });

    it('should work with mixed sync and async dependencies', async function () {
      fount.register('syncDep', 'sync');
      fount.register('asyncDep', Promise.resolve('async'));

      const result = await fount.inject(function (syncDep: string, asyncDep: string) {
        return `${syncDep} and ${asyncDep}`;
      });

      expect(result).toEqual('sync and async');
    });
  });

  describe('RegisterFactory with type annotations', function () {
    it('should work when registering factory with type annotations', function () {
      fount.register('basePrice', 100);
      fount.register('taxRate', 0.15);

      fount.registerFactory('totalPrice', function (basePrice: number, taxRate: number) {
        return basePrice * (1 + taxRate);
      });

      const result = fount.get('totalPrice');
      expect(result).toBeCloseTo(115, 10);
    });

    it('should work with explicit dependencies and type annotations', function () {
      fount.register('width', 10);
      fount.register('height', 5);

      fount.registerFactory('area', ['width', 'height'], function (w: number, h: number) {
        return w * h;
      });

      const result = fount.get('area');
      expect(result).toEqual(50);
    });

    it('should work with scoped lifecycle and type annotations', function () {
      fount.register('sessionId', 'abc123');
      fount.register('timestamp', Date.now());

      fount.registerFactory('sessionData', ['sessionId', 'timestamp'],
        function (id: string, ts: number) {
          return { sessionId: id, createdAt: ts };
        },
        'scoped'
      );

      const result1 = fount.get('sessionData', 'scope1');
      const result2 = fount.get('sessionData', 'scope1');
      const result3 = fount.get('sessionData', 'scope2');

      expect(result1).toEqual(result2); // Same scope returns same instance
      expect(result1.sessionId).toEqual('abc123');
      expect(result3.sessionId).toEqual('abc123');
    });

    it('should work with static lifecycle and type annotations', function () {
      let callCount = 0;
      fount.register('seed', 42);

      fount.registerFactory('randomValue', function (seed: number) {
        callCount++;
        return seed + callCount;
      }, 'static');

      const result1 = fount.get('randomValue');
      const result2 = fount.get('randomValue');

      expect(result1).toEqual(43); // First call: 42 + 1
      expect(result2).toEqual(43); // Static, so same value
      expect(callCount).toEqual(1); // Only called once
    });
  });

  describe('Edge cases with type annotations', function () {
    it('should work with rest parameters and type annotations', function () {
      fount.register('first', 1);
      fount.register('second', 2);

      // Explicit dependency array needed for rest params
      const result = fount.invoke(['first', 'second'], function (first: number, ...rest: number[]) {
        return [first, ...rest].reduce((sum, n) => sum + n, 0);
      });

      expect(result).toEqual(3);
    });

    it('should work with destructured parameters and type annotations', function () {
      fount.register('config', { debug: true, verbose: false });

      const result = fount.invoke(function (config: { debug: boolean; verbose: boolean }) {
        return config.debug ? 'debug mode' : 'normal mode';
      });

      expect(result).toEqual('debug mode');
    });

    it('should work with arrow functions and type annotations', function () {
      fount.register('multiplier', 3);
      fount.register('addend', 7);

      const result = fount.invoke((multiplier: number, addend: number) => multiplier * addend);

      expect(result).toEqual(21);
    });

    it('should work with const assertions', function () {
      const CONFIG = {
        mode: 'production',
        port: 8080
      } as const;

      fount.register('appConfig', CONFIG);

      const result = fount.invoke(function (appConfig: typeof CONFIG) {
        return `Running in ${appConfig.mode} on port ${appConfig.port}`;
      });

      expect(result).toEqual('Running in production on port 8080');
    });

    it('should work with intersection types', function () {
      interface Named {
        name: string;
      }
      interface Aged {
        age: number;
      }
      type Person = Named & Aged;

      fount.register('person', { name: 'Charlie', age: 35 });

      const result = fount.invoke(function (person: Person) {
        return `${person.name} is ${person.age}`;
      });

      expect(result).toEqual('Charlie is 35');
    });

    it('should work with literal types', function () {
      fount.register('status', 'active' as 'active' | 'inactive');
      fount.register('count', 5);

      const result = fount.invoke(function (status: 'active' | 'inactive', count: number) {
        return status === 'active' ? count : 0;
      });

      expect(result).toEqual(5);
    });

    it('should work with async/await and type annotations', async function () {
      fount.register('apiKey', Promise.resolve('secret-key'));
      fount.register('endpoint', Promise.resolve('/api/data'));

      const result = await fount.inject(function (apiKey: string, endpoint: string) {
        return Promise.resolve({ Authorization: `Bearer ${apiKey}`, path: endpoint });
      });

      expect(result).toEqual({ Authorization: 'Bearer secret-key', path: '/api/data' });
    });
  });
});
