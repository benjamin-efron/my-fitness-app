/** @jest-environment node */
const { lint } = require('../testing');

const REPORTED = [expect.stringMatching(/^app\/database-only-in-data: .*src\/data\//)];

test.each([
  "import { openDatabaseAsync } from 'expo-sqlite';",
  "import type { SQLiteDatabase } from 'expo-sqlite';",
  "import Storage from 'expo-sqlite/kv-store';",
  "export * from 'expo-sqlite';",
  "const sqlite = require('expo-sqlite');",
  "const sqlite = import('expo-sqlite');",
  "import sqlite = require('expo-sqlite');",
  "type Database = import('expo-sqlite').SQLiteDatabase;",
])('a screen cannot use the database: %s', (code) => {
  expect(lint('src/app/program/index.tsx', code)).toEqual(REPORTED);
});

test.each(['src/data/openDatabase.ts', 'src/testing/database.ts', 'src/app/debug/index.test.tsx'])('%s can use it', (file) => {
  expect(lint(file, "import { openDatabaseAsync } from 'expo-sqlite';")).toEqual([]);
});

test('a screen can use the functions in src/data/', () => {
  expect(lint('src/app/program/index.tsx', "import { getProgram } from '@/data/programStorage';")).toEqual([]);
});
