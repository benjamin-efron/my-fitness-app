const { onImport } = require('../imports');

module.exports = {
  files: ['src/**'],
  // Tests can make the database fail, to check what the app does then.
  ignores: ['src/data/**', 'src/testing/**', '**/*.test.*'],
  rule: {
    meta: {
      type: 'problem',
      docs: { description: 'Only src/data/ talks to the database' },
      messages: {
        database:
          "Only src/data/ can use expo-sqlite. Use a function from there instead, such as getProgram in src/data/programStorage.ts, or add one if none does what you need.",
      },
      schema: [],
    },
    create: (context) =>
      onImport((source, node) => {
        if (source === 'expo-sqlite' || source.startsWith('expo-sqlite/')) {
          context.report({ node, messageId: 'database' });
        }
      }),
  },
};
