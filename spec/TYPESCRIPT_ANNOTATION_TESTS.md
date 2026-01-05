# TypeScript Type Annotation Test Coverage

This document describes the test coverage for TypeScript type annotations with `inject` and `invoke` functions.

## Test File
`spec/typescript-annotations.spec.ts`

## Summary

**29 comprehensive tests** ensuring that functions with TypeScript type annotations work correctly with fount's dependency injection system.

## Test Categories

### 1. Invoke with Type Annotations (11 tests)

Tests that verify synchronous dependency injection works with various TypeScript type annotations:

- ✅ Simple type annotations (`string`, `number`)
- ✅ Complex type annotations (interfaces, custom types)
- ✅ Union types (`number | string`)
- ✅ Array type annotations (`number[]`)
- ✅ Generic type annotations (`Record<string, any>`)
- ✅ Optional parameters (with explicit dependency array)
- ✅ Default parameter values (with explicit dependency array)
- ✅ Namespaced dependencies with type annotations
- ✅ Explicit dependency array with type annotations
- ✅ Readonly type annotations (`readonly number[]`)
- ✅ Tuple type annotations (`[number, number]`)

### 2. Inject with Type Annotations (7 tests)

Tests that verify asynchronous dependency injection works with TypeScript type annotations:

- ✅ Async functions with type annotations
- ✅ Complex async type annotations (interfaces)
- ✅ Promise type annotations
- ✅ Explicit dependency array with async type annotations
- ✅ Namespaced async dependencies with type annotations
- ✅ Factory functions with type annotations
- ✅ Mixed sync and async dependencies

### 3. RegisterFactory with Type Annotations (4 tests)

Tests that verify factory registration works with TypeScript type annotations:

- ✅ Factory registration with type annotations
- ✅ Explicit dependencies with type annotations
- ✅ Scoped lifecycle with type annotations
- ✅ Static lifecycle with type annotations

### 4. Edge Cases with Type Annotations (7 tests)

Tests that verify edge cases and advanced TypeScript features:

- ✅ Rest parameters with type annotations (requires explicit dependency array)
- ✅ Destructured parameters with type annotations
- ✅ Arrow functions with type annotations
- ✅ Const assertions (`as const`)
- ✅ Intersection types (`Type1 & Type2`)
- ✅ Literal types (`'active' | 'inactive'`)
- ✅ Async/await with type annotations

## Key Findings

### Works Automatically
Most TypeScript type annotations work seamlessly with fount's automatic dependency detection through parameter name introspection:
- Basic types (string, number, boolean)
- Complex types (interfaces, type aliases, generics)
- Union and intersection types
- Array and tuple types
- Literal types

### Requires Explicit Dependency Array
Some TypeScript features require using an explicit dependency array:
- **Optional parameters** (`param?: Type`) - TypeScript sees these as optional, but fount will try to resolve them
- **Default parameters** (`param: Type = defaultValue`) - Same issue as optional parameters
- **Rest parameters** (`...args: Type[]`) - Parameter introspection cannot handle rest parameters correctly

### Example: Automatic Detection
```typescript
// Works automatically - parameters extracted from function signature
fount.invoke(function (userName: string, userAge: number) {
  return `${userName} is ${userAge} years old`;
});
```

### Example: Explicit Dependencies Required
```typescript
// Optional/default params need explicit array
fount.invoke(['base'], function (base: number, multiplier: number = 2) {
  return base * multiplier;
});
```

## Test Results

All 29 tests pass successfully:
```
✓ spec/typescript-annotations.spec.ts (29 tests) 15ms
```

Total test suite: **110 tests** (81 original + 29 new)

## Coverage Impact

This test suite increases confidence that:
1. TypeScript users can use type annotations without breaking dependency injection
2. Type safety and runtime dependency injection work together
3. Both sync (`invoke`) and async (`inject`) flows work correctly
4. All lifecycle modes (factory, scoped, static) work with type annotations
5. Edge cases are handled appropriately

## Recommendations

When using fount with TypeScript:
- Use type annotations freely for type safety
- Let fount auto-detect dependencies by parameter names
- Use explicit dependency arrays for optional/default/rest parameters
- Follow underscore naming for namespaced dependencies (`config_apiUrl` for `config.apiUrl`)
