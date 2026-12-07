import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('设计 lint 拦截对比度、无效引用和配色漂移', t => {
  const root = new URL('../', import.meta.url);
  const fixture = mkdtempSync(join(tmpdir(), 'quanlan-design-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  mkdirSync(join(fixture, 'scripts'));
  mkdirSync(join(fixture, 'src'));
  symlinkSync(fileURLToPath(new URL('node_modules', root)), join(fixture, 'node_modules'), 'junction');
  const script = join(fixture, 'scripts/design-lint.mjs');
  copyFileSync(new URL('scripts/design-lint.mjs', root), script);
  const design = readFileSync(new URL('DESIGN.md', root), 'utf8');
  const css = readFileSync(new URL('src/styles.css', root), 'utf8');

  const lint = (source, theme, expectedStatus, expectedOutput) => {
    writeFileSync(join(fixture, 'DESIGN.md'), source);
    writeFileSync(join(fixture, 'src/styles.css'), theme);
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    if (result.error) throw result.error;
    const output = result.stdout + result.stderr;
    assert.equal(result.status, expectedStatus, output);
    assert.match(output, expectedOutput);
  };

  lint(design, css, 0, /token-summary/);
  lint(design.replace(/badge-text: "#[\da-f]+"/i, 'badge-text: "#96672f"'), css, 1, /warning contrast-ratio components\.nav-count-badge/);
  lint(design.replace('{colors.on-primary}', '{colors.missing}'), css, 1, /error .*colors\.missing/);
  lint(design, css.replace(/--color-primary-foreground: #[\da-f]+/i, '--color-primary-foreground: #fffffe'), 1, /颜色不一致.*colors\.on-primary/);
});
