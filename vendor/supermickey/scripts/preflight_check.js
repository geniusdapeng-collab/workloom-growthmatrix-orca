#!/usr/bin/env node
/**
 * Preflight Check — 运行前预检
 * 用法: node scripts/preflight_check.js [repoRoot]
 */
const fs = require('fs');
const path = require('path');

const repo = process.argv[2] || path.join(__dirname, '..');
// Git checkout order and timestamps are not content proofs.
require('./compile-skills.js').main(true, repo);
