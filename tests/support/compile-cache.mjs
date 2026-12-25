import {enableCompileCache} from 'node:module';
import {fileURLToPath} from 'node:url';
enableCompileCache(fileURLToPath(new URL('../../node_modules/.cache/node-compile-cache',import.meta.url)));
