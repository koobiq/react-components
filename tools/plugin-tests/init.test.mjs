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

  test('--share migrates the plugin and marketplace from before 2.0.0', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: {
            'koobiq@koobiq-react': true,
            'koobiq-react@koobiq-react': true,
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
        'koobiq-react@koobiq': true,
      });

      assert.deepEqual(
        Object.keys(plan.settings.content.extraKnownMarketplaces).sort(),
        ['koobiq', 'other']
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces.koobiq.source.repo,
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

  test('--share keeps a fork marketplace and its enabled plugin', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          enabledPlugins: { 'koobiq@koobiq-react': true },
          extraKnownMarketplaces: {
            'koobiq-react': {
              source: { source: 'github', repo: 'acme/react-components' },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.equal(plan.settings.action, 'update');

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq@koobiq-react'],
        true
      );

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq'],
        true
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'].source
          .repo,
        'acme/react-components'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share refuses when koobiq is already another marketplace', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          extraKnownMarketplaces: {
            koobiq: {
              source: { source: 'github', repo: 'other/plugins' },
            },
            'koobiq-react': {
              source: { source: 'github', repo: 'koobiq/react-components' },
            },
          },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.equal(plan.settings.action, 'conflict');
      assert.match(plan.settings.note, /other\/plugins/);
      assert.equal(plan.settings.content, undefined);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share refuses when the legacy marketplace pins a ref', () => {
    const root = tempRoot();

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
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
        plan.settings.content.enabledPlugins['koobiq-react@koobiq'],
        false
      );

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq@koobiq-react'],
        undefined
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces.koobiq.autoUpdate,
        false
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'],
        undefined
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('--share keeps an unrelated marketplace under the former name', () => {
    const root = tempRoot();

    const unrelated = {
      source: { source: 'github', repo: 'example/not-koobiq' },
    };

    try {
      fs.mkdirSync(path.join(root, '.claude'));

      fs.writeFileSync(
        path.join(root, '.claude', 'settings.json'),
        JSON.stringify({
          extraKnownMarketplaces: { 'koobiq-react': unrelated },
        })
      );

      const { plan } = planInit({ root, share: true });

      assert.deepEqual(
        plan.settings.content.extraKnownMarketplaces['koobiq-react'],
        unrelated
      );

      assert.equal(
        plan.settings.content.extraKnownMarketplaces.koobiq.source.repo,
        'koobiq/react-components'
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
        enabledPlugins: { 'koobiq-react@koobiq': true },
        extraKnownMarketplaces: { koobiq: { source: {} } },
      }
    );

    assert.deepEqual(merged.enabledPlugins, {
      other: true,
      'koobiq-react@koobiq': true,
    });

    assert.deepEqual(merged.permissions, { allow: ['Bash(npm test)'] });

    const root = tempRoot();

    try {
      const { plan } = planInit({ root, share: true });

      assert.equal(plan.action, 'create');
      assert.equal(plan.settings.action, 'create');

      assert.equal(
        plan.settings.content.enabledPlugins['koobiq-react@koobiq'],
        true
      );

      // Teammates clone only the marketplace and the plugin, not the DS repo.
      assert.deepEqual(
        plan.settings.content.extraKnownMarketplaces.koobiq.source.sparsePaths,
        ['.claude-plugin', 'plugins']
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
