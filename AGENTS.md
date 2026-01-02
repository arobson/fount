# fount

This repository needs to adapt to several considerations:

* This is an npm module that should be usable in Node versions 18 or greater
* The source code is written in TypeScript and so all the source code in src and spec should be written in TypeScript
* The output should be usable usable from both TypeScript and JavaScript and support both import and require usage
* Tests should be written using vitest
* Use semistandard (with TypeScript parser/plugin) for linting
* Include a Makefile with commands for test and release
* Remove any use of chai or chai-as-promised by rewriting assertions to work with await and async test functions
* Use standard-version to cut new releasess
