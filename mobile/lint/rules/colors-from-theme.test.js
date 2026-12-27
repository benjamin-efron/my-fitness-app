/** @jest-environment node */
const { lint } = require('../testing');

const REPORTED = [expect.stringMatching(/^app\/colors-from-theme: .*src\/constants\/theme\.ts/)];
const SCREEN = 'src/app/index.tsx';

test.each([
  "const style = { color: '#1C1C1E' };",
  "const style = { color: '#fff' };",
  "const style = { backgroundColor: 'rgba(0, 0, 0, 0.5)' };",
  'const style = { backgroundColor: `rgba(0, 0, 0, ${opacity})` };',
  "const style = { borderColor: 'red' };",
  "const style = { color: done ? 'green' : colors.text };",
  "const icon = <Icon tintColor=\"white\" />;",
  "const icon = <Icon color={'white'} />;",
  "const highlight = '#FF9500';",
  "const color = 'red';",
  "function Badge({ color = 'red' }) {}",
  "const style = { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)' };",
  "const toggle = <Switch trackColor={{ true: 'green' }} />;",
  "const shape = <Path fill=\"red\" />;",
])('a color has to come from the theme: %s', (code) => {
  expect(lint(SCREEN, code)).toEqual(REPORTED);
});

test.each([
  'const style = { color: colors.text };',
  "const style = { borderColor: 'transparent' };",
  "const style = { color: kind === 'warning' ? colors.warning : colors.text };",
  "const text = 'Fixed in #123456, not a red flag';",
  "const equipment = { name: 'orange' };",
  "const badge = <Badge color=\"primary\" />;",
  "const colors = { red: 'done' };",
  "const moves = ['width', 'backgroundColor'];",
])('this is fine: %s', (code) => {
  expect(lint(SCREEN, code)).toEqual([]);
});

test.each(['src/constants/theme.ts', 'src/app/index.test.tsx'])('%s can have colors', (file) => {
  expect(lint(file, "const color = '#1C1C1E';")).toEqual([]);
});
