import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lint } from '@google/design.md/linter';

const root = new URL('../', import.meta.url);
const design = new URL('DESIGN.md', root);
const cli = fileURLToPath(import.meta.resolve('@google/design.md'));
const result = spawnSync(process.execPath, [cli, 'lint', 'DESIGN.md', '--format', 'json'], {
  cwd: root,
  encoding: 'utf8',
});
if (result.error) throw result.error;
if (result.stderr) process.stderr.write(result.stderr);
const { findings } = JSON.parse(result.stdout);
for (const { severity, rule, path, message } of findings) {
  console.log(`${severity} ${rule ?? ''} ${path ?? ''} ${message}`);
  if (severity === 'error' || (severity === 'warning' && rule?.includes('contrast-ratio'))) process.exitCode = 1;
}
if (result.status !== 0) process.exitCode = 1;

const theme = readFileSync(new URL('src/styles.css', root), 'utf8').match(/@theme\s*\{([^}]*)\}/)?.[1];
if (!theme) throw new Error('src/styles.css 缺少 @theme');
const cssColors = new Map([...theme.matchAll(/--color-([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
const cssNames = new Map([
  ['on-primary', 'primary-foreground'],
  ['on-secondary', 'secondary-foreground'],
  ['on-destructive', 'destructive-foreground'],
]);
const { designSystem } = lint(readFileSync(design, 'utf8'), { rules: [] });
for (const [name, { hex }] of designSystem.colors) {
  const cssName = cssNames.get(name) ?? name;
  const cssColor = cssColors.get(cssName);
  if (cssColor !== undefined && cssColor.toLowerCase() !== hex.toLowerCase()) {
    console.error(`颜色不一致：DESIGN.md colors.${name} 为 ${hex}，src/styles.css --color-${cssName} 为 ${cssColor}`);
    process.exitCode = 1;
  }
}
