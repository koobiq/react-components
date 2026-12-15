import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  chooseTarget,
  mergeSettings,
  planInit,
  renderBlock,
} from '../../plugins/koobiq-react/scripts/init-agents.mjs';

const BLOCK = [
  '<!-- koobiq:begin v1 -->',
  'rules',
  '<!-- koobiq:exceptions:begin -->',
  '<!-- koobiq:exceptions:end -->',
  '<!-- koobiq:end -->',
].join('\n');

const tempRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'koobiq-init-'));

describe('init-agents', () => {
  test('creates, appends, updates idempotently and keeps exceptions', () => {
    const created = renderBlock(null, BLOCK);

    assert.equal(created.action, 'create');

    const appended = renderBlock('# Project\n', BLOCK);

    assert.equal(appended.action, 'append');
    assert.match(appended.text, /^# Project\n\n<!-- koobiq:begin v1 -->/);
    assert.equal(renderBlock(appended.text, BLOCK).action, 'unchanged');

    const edited = appended.text
      .replace('rules', 'old rules')
      .replace(
        '<!-- koobiq:exceptions:begin -->\n',
        '<!-- koobiq:exceptions:begin -->\n- allow import/other-ui-kit — charts\n'
      );

    const updated = renderBlock(edited, BLOCK);

    assert.equal(updated.action, 'update');
    assert.match(updated.text, /\nrules\n/);
    assert.match(updated.text, /- allow import\/other-ui-kit — charts/);
  });

  test('refuses duplicate or broken markers', () => {
    assert.equal(renderBlock(`${BLOCK}\n${BLOCK}\n`, BLOCK).action, 'conflict');

    assert.equal(
      renderBlock('<!-- koobiq:begin v1 -->\nno end\n', BLOCK).action,
      'conflict'
    );
  });

  test('chooses AGENTS.md and notes a missing @AGENTS.md import', () => {
    const root = tempRoot();

    try {
      assert.equal(chooseTarget(root).target, 'AGENTS.md');

      fs.writeFileSync(path.join(root, 'CLAUDE.md'), '# Claude\n');
      assert.equal(chooseTarget(root).target, 'CLAUDE.md');

      fs.writeFileSync(path.join(root, 'AGENTS.md'), '# Agents\n');

      const choice = chooseTarget(root);

      assert.equal(choice.target, 'AGENTS.md');
      assert.match(choice.notes.join(' '), /@AGENTS\.md/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share migrates the plugin from before 2.0.0', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: {
            'koobiq@koobiq-react': true,
            other: true,
          },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: { source: 'github', repo: 'koobiq/react-components' },
            },
            other: { source: { source: 'github', repo: 'example/other' } },
          },
        })
      );

      const { plan, text } = planInit({ root, share: true });

      assert.deepEqual(plan.settings.content.enabledPlugins, {
        other: true,
        'koobiq-react@koobiq-react': true,
      });

      assert.deepEqual(
        Object.keys(plan.settings.content.extraKnownMarketplaces).sort(),
        ['koobiq-react', 'other']
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].source
          .repo,
        'koobiq/react-components'
      );

      fs.writeFileSync(path.join(root, plan.target), text);

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        plan.settingsText
      );

      const second = planInit({ root, share: true }).plan;
      assert.equal(second.action, 'unchanged');
      assert.equal(second.settings.action, 'unchanged');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share refuses when koobiq-react is another marketplace', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: { source: 'github', repo: 'acme/react-components' },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.equal(plan.settings.action, 'conflict');
      assert.match(plan.settings.note, /acme\/react-components/);
      assert.equal(plan.settings.content, undefined);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share refuses a pinned marketplace without the new plugin', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: { 'koobiq@koobiq-react': true },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: {
                source: 'github',
                repo: 'koobiq/react-components',
                ref: '0.38.0',
              },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.equal(plan.settings.action, 'conflict');
      assert.match(plan.settings.note, /0\.38\.0/);
      assert.match(plan.settings.note, /enabledPlugins/);
      assert.match(plan.settings.note, /remove source\.ref/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share keeps a pinned ref when the new plugin is configured', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: { 'koobiq-react@koobiq-react': true },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: {
                source: 'github',
                repo: 'koobiq/react-components',
                ref: '0.40.0',
              },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.notEqual(plan.settings.action, 'conflict');

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq-react'],
        true
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].source.ref,
        '0.40.0'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share keeps the legacy plugin entry when the marketplace is pinned', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: {
            'koobiq@koobiq-react': true,
            'koobiq-react@koobiq-react': true,
          },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: {
                source: 'github',
                repo: 'koobiq/react-components',
                ref: '0.38.0',
              },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.notEqual(plan.settings.action, 'conflict');

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq@koobiq-react'],
        true
      );

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq-react'],
        true
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].source.ref,
        '0.38.0'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share keeps an explicit disable and autoUpdate false', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: { 'koobiq@koobiq-react': false },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: { source: 'github', repo: 'koobiq/react-components' },
              autoUpdate: false,
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq-react'],
        false
      );

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq@koobiq-react'],
        undefined
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].autoUpdate,
        false
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share merges the marketplace without overwriting settings', () => {
    const merged = mergeSettings(
      {
        permissions: { allow: ['Bash(npm test)'] },
        enabledPlugins: { other: true },
      },
      {
        enabledPlugins: { 'koobiq-react@koobiq-react': true },
        extraKnownMarketplaces: { 'koobiq-react': { source: {} } },
      }
    );

    assert.deepEqual(merged.enabledPlugins, {
      other: true,
      'koobiq-react@koobiq-react': true,
    });

    assert.deepEqual(merged.permissions, { allow: ['Bash(npm test)'] });

    const root = tempRoot();

    try {
      const { plan } = planInit({ root, share: true });

      assert.equal(plan.action, 'create');
      assert.equal(plan.settings.action, 'create');

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq-react'],
        true
      );

      // Teammates clone only the marketplace and the plugin, not the DS repo.
      assert.deepEqual(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].source
          .sparsePaths,
        ['.claude-plugin', 'plugins']
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
