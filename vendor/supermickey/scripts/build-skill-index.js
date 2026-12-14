#!/usr/bin/env node
// Keep the historic command, but compile both views from the same parsed records.
require('./compile-skills.js').main(process.argv.includes('--check'));
