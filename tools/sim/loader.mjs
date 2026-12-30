// Lets Node run the game's browser modules: maps the bare names the browser's importmap provides
// ("three", "rapier") to the installed npm packages. Used as: node --import ./tools/sim/loader.mjs …
import { register } from 'node:module';
register(new URL('./hooks.mjs', import.meta.url));
