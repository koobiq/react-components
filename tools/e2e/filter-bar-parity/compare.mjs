/**
 * Paired Angular ↔ React visual comparator for FilterBar.
 *
 *   node tools/e2e/filter-bar-parity/compare.mjs \
 *     --angular-origin http://127.0.0.1:4200 \
 *     --react-origin http://127.0.0.1:6007 \
 *     --out test-results/filter-bar-parity
 *
 * PNG decoding/encoding runs in a dedicated blank Chromium page via Canvas,
 * so no native image dependency is required. Comparison is exact RGBA (zero threshold).
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

import { scenes, sceneHelpers } from './scenes.mjs';

const UNREVIEWED_DIFF_PIXEL = [255, 0, 128, 255];
const REVIEWED_DIFF_PIXEL = [255, 180, 0, 255];

const isPositiveInteger = (value) =>
  Number.isInteger(value) && Number(value) > 0;

const assertValidRegions = (reviewed, width, height) => {
  if (!Array.isArray(reviewed)) {
    throw new TypeError('Reviewed regions must be an array.');
  }

  for (const region of reviewed) {
    if (
      !region ||
      typeof region.name !== 'string' ||
      region.name.trim().length === 0 ||
      !Number.isInteger(region.x) ||
      !Number.isInteger(region.y) ||
      !isPositiveInteger(region.width) ||
      !isPositiveInteger(region.height) ||
      region.x < 0 ||
      region.y < 0 ||
      region.x + region.width > width ||
      region.y + region.height > height
    ) {
      throw new RangeError(
        `Invalid reviewed region coordinates for "${region?.name ?? 'unnamed'}" inside ${width}x${height}.`
      );
    }
  }
};

/**
 * Compares two tightly packed RGBA buffers with a zero per-channel threshold.
 * Unchanged pixels are transparent; reviewed changes are amber; unreviewed changes are magenta.
 */
export const compareRgba = (angular, react, width, height, reviewed = []) => {
  if (!isPositiveInteger(width) || !isPositiveInteger(height)) {
    throw new RangeError(
      `Dimension mismatch or invalid dimensions: expected positive integer width/height, got ${width}x${height}.`
    );
  }

  const expectedLength = width * height * 4;

  if (angular.length !== expectedLength || react.length !== expectedLength) {
    throw new RangeError(
      `RGBA buffer length mismatch for dimensions ${width}x${height}: expected ${expectedLength} bytes, got angular=${angular.length}, react=${react.length}.`
    );
  }

  assertValidRegions(reviewed, width, height);

  // Boolean union mask: a changed pixel inside any region is reviewed, and
  // any number of regions is supported (no index wrap at 255).
  const mask = new Uint8Array(width * height);

  for (const region of reviewed) {
    for (let y = region.y; y < region.y + region.height; y += 1) {
      mask.fill(1, y * width + region.x, y * width + region.x + region.width);
    }
  }

  const diff = new Uint8Array(expectedLength);
  const changedPixelOffsets = [];
  let totalChangedPixels = 0;
  let unreviewedChangedPixels = 0;

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * 4;

    if (
      angular[offset] === react[offset] &&
      angular[offset + 1] === react[offset + 1] &&
      angular[offset + 2] === react[offset + 2] &&
      angular[offset + 3] === react[offset + 3]
    ) {
      continue;
    }

    totalChangedPixels += 1;
    changedPixelOffsets.push(offset);

    if (mask[pixel]) {
      diff.set(REVIEWED_DIFF_PIXEL, offset);
    } else {
      unreviewedChangedPixels += 1;
      diff.set(UNREVIEWED_DIFF_PIXEL, offset);
    }
  }

  // Count each region's membership separately so overlapping regions each
  // account for a changed pixel.
  const regionCounts = reviewed.map((region) => ({
    ...region,
    totalChangedPixels: 0,
  }));

  for (const region of regionCounts) {
    for (const offset of changedPixelOffsets) {
      const pixel = offset / 4;
      const x = pixel % width;
      const y = Math.floor(pixel / width);

      if (
        x >= region.x &&
        x < region.x + region.width &&
        y >= region.y &&
        y < region.y + region.height
      ) {
        region.totalChangedPixels += 1;
      }
    }
  }

  return {
    width,
    height,
    totalPixels: width * height,
    totalChangedPixels,
    unreviewedChangedPixels,
    regions: regionCounts,
    changedPixelOffsets,
    diff,
  };
};

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

const gitOutput = (args) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};

const waitForServer = async (origin, label, timeoutMs = 30_000) => {
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    try {
      const response = await fetch(origin, { redirect: 'manual' });

      if (response.status >= 200 && response.status < 400) return;
    } catch {
      // Server is still starting.
    }

    if (Date.now() >= deadline) {
      throw new Error(`${label} server at ${origin} did not become ready.`);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }
};

const parseArgs = (argv) => {
  const options = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (
      arg === '--angular-origin' ||
      arg === '--react-origin' ||
      arg === '--out' ||
      arg === '--only'
    ) {
      const value = argv[index + 1];

      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for ${arg}.`);
      }

      options[arg.slice(2)] = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
};

const resolveTarget = (page, capture, framework) => {
  if (capture.type === 'testId') {
    return page.getByTestId(capture.testId);
  }

  const selector =
    framework === 'angular' ? capture.angularSelector : capture.reactSelector;

  return page.locator(selector);
};

const prepareReactPage = async (page, storyId, clock, locale) => {
  await page.clock.setFixedTime(new Date(clock));

  const localeParam = locale ? `&locale=${encodeURIComponent(locale)}` : '';

  await page.goto(
    `/iframe.html?id=${storyId}&viewMode=story&globals=a11y.manual:!true${localeParam}`
  );

  const phase = await page
    .waitForFunction(() => {
      if (document.body.classList.contains('sb-show-errordisplay')) {
        return 'errored';
      }

      const current = window.__STORYBOOK_PREVIEW__?.currentRender?.phase;

      return ['finished', 'errored', 'aborted'].includes(current ?? '')
        ? current
        : undefined;
    })
    .then((handle) => handle.jsonValue());

  if (phase !== 'finished') {
    throw new Error(`Story "${storyId}" did not finish rendering (${phase}).`);
  }
};

const createCanvasCodec = async (browser) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto('about:blank');

  const decode = async (pngBuffer) => {
    const base64 = Buffer.from(pngBuffer).toString('base64');

    return page
      .evaluate(async (data) => {
        const binary = Uint8Array.from(atob(data), (char) =>
          char.charCodeAt(0)
        );

        const bitmap = await createImageBitmap(
          new Blob([binary], { type: 'image/png' })
        );

        const canvas = document.createElement('canvas');

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (!ctx) throw new Error('2D canvas context is unavailable.');

        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();

        const {
          data: rgba,
          width,
          height,
        } = ctx.getImageData(0, 0, canvas.width, canvas.height);

        return { width, height, rgba: Array.from(rgba) };
      }, base64)
      .then(({ width, height, rgba }) => ({
        width,
        height,
        rgba: Uint8Array.from(rgba),
      }));
  };

  const encode = async (rgba, width, height) => {
    const data = Array.from(rgba);

    const base64 = await page.evaluate(
      ({ pixels, w, h }) => {
        const canvas = document.createElement('canvas');

        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext('2d');

        if (!ctx) throw new Error('2D canvas context is unavailable.');

        const imageData = ctx.createImageData(w, h);

        imageData.data.set(pixels);
        ctx.putImageData(imageData, 0, 0);

        return canvas.toDataURL('image/png').split(',')[1];
      },
      { pixels: data, w: width, h: height }
    );

    return Buffer.from(base64, 'base64');
  };

  const close = () => context.close();

  return { decode, encode, close };
};

const runCli = async () => {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.info(
      'Usage: node tools/e2e/filter-bar-parity/compare.mjs --angular-origin <url> --react-origin <url> --out <dir> [--only <basename>]'
    );

    return;
  }

  if (!options['angular-origin'] || !options['react-origin'] || !options.out) {
    throw new Error(
      'Required arguments: --angular-origin <url>, --react-origin <url>, --out <dir>.'
    );
  }

  const angularOrigin = options['angular-origin'].replace(/\/$/, '');
  const reactOrigin = options['react-origin'].replace(/\/$/, '');
  const outDir = resolve(options.out);
  const require = createRequire(import.meta.url);

  const {
    version: playwrightVersion,
  } = require('@playwright/test/package.json');

  const reactPackage = JSON.parse(
    await readFile(resolve('packages/components/package.json'), 'utf8')
  );

  await mkdir(outDir, { recursive: true });

  await Promise.all([
    waitForServer(angularOrigin, 'Angular'),
    waitForServer(reactOrigin, 'React'),
  ]);

  const browser = await chromium.launch();
  const codec = await createCanvasCodec(browser);
  const browserVersion = browser.version();

  const contextOptions = {
    viewport: { width: 1200, height: 720 },
    deviceScaleFactor: 2,
    locale: 'ru-RU',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  };

  const angularContext = await browser.newContext(contextOptions);

  const reactContext = await browser.newContext({
    ...contextOptions,
    baseURL: reactOrigin,
  });

  const angularPage = await angularContext.newPage();
  const reactPage = await reactContext.newPage();

  const selectedScenes = options.only
    ? { [options.only]: scenes[options.only] }
    : scenes;

  if (options.only && !scenes[options.only]) {
    throw new Error(`Unknown scene basename: ${options.only}`);
  }

  const statusOutput = gitOutput(['status', '--porcelain']);

  const environment = {
    node: process.version,
    platform: `${process.platform}/${process.arch}`,
    playwright: playwrightVersion,
    chromium: browserVersion,
    userAgent: await angularPage.evaluate(() => navigator.userAgent),
    reactPackageVersion: reactPackage.version,
    reactGitSha: process.env.REACT_GIT_SHA || gitOutput(['rev-parse', 'HEAD']),
    reactGitDirty:
      process.env.REACT_GIT_DIRTY !== undefined
        ? process.env.REACT_GIT_DIRTY === 'true'
        : statusOutput === null
          ? null
          : statusOutput.length > 0,
    angularReferenceSha: process.env.ANGULAR_REFERENCE_SHA ?? '95e4ff4f1',
  };

  const reports = [];
  let failedPairs = 0;

  try {
    for (const [basename, scene] of Object.entries(selectedScenes)) {
      await angularPage.clock.setFixedTime(new Date(scene.clock));

      await angularPage.goto(`${angularOrigin}${scene.angular.path}`, {
        waitUntil: 'networkidle',
      });

      await scene.angular.steps(angularPage);
      await sceneHelpers.settle(angularPage);

      await prepareReactPage(
        reactPage,
        scene.react.storyId,
        scene.clock,
        scene.locale
      );

      await scene.react.steps(reactPage);
      await sceneHelpers.settle(reactPage);

      for (const theme of scene.themes) {
        await sceneHelpers.applyTheme(angularPage, theme);
        await sceneHelpers.applyTheme(reactPage, theme);
        await sceneHelpers.settle(angularPage);
        await sceneHelpers.settle(reactPage);

        const angularTarget = resolveTarget(
          angularPage,
          scene.capture,
          'angular'
        );

        const reactTarget = resolveTarget(reactPage, scene.capture, 'react');

        const [angularPng, reactPng] = await Promise.all([
          angularTarget.screenshot({ animations: 'disabled' }),
          reactTarget.screenshot({ animations: 'disabled' }),
        ]);

        const stem = `${basename}-${theme}`;
        const angularPath = join(outDir, `${stem}-angular.png`);
        const reactPath = join(outDir, `${stem}-react.png`);

        await writeFile(angularPath, angularPng);
        await writeFile(reactPath, reactPng);

        const [angularDecoded, reactDecoded] = await Promise.all([
          codec.decode(angularPng),
          codec.decode(reactPng),
        ]);

        const sameDimensions =
          angularDecoded.width === reactDecoded.width &&
          angularDecoded.height === reactDecoded.height;

        const comparison = sameDimensions
          ? compareRgba(
              angularDecoded.rgba,
              reactDecoded.rgba,
              angularDecoded.width,
              angularDecoded.height,
              scene.reviewedRegions
            )
          : null;

        let diffPath = null;

        if (comparison) {
          diffPath = join(outDir, `${stem}-diff.png`);

          await writeFile(
            diffPath,
            await codec.encode(
              comparison.diff,
              comparison.width,
              comparison.height
            )
          );
        }

        if (!comparison || comparison.unreviewedChangedPixels > 0) {
          failedPairs += 1;
        }

        const report = {
          scene: basename,
          title: scene.title,
          theme,
          status: !comparison
            ? 'dimension-mismatch'
            : comparison.unreviewedChangedPixels === 0
              ? 'pass'
              : 'pixel-diff',
          angular: {
            origin: angularOrigin,
            path: scene.angular.path,
            pngSha256: sha256(angularPng),
            width: angularDecoded.width,
            height: angularDecoded.height,
          },
          react: {
            origin: reactOrigin,
            storyId: scene.react.storyId,
            pngSha256: sha256(reactPng),
            width: reactDecoded.width,
            height: reactDecoded.height,
          },
          comparison: comparison
            ? {
                width: comparison.width,
                height: comparison.height,
                totalPixels: comparison.totalPixels,
                totalChangedPixels: comparison.totalChangedPixels,
                unreviewedChangedPixels: comparison.unreviewedChangedPixels,
                regions: comparison.regions,
              }
            : null,
          reviewedRegions: scene.reviewedRegions,
          environment,
          artifacts: {
            angular: angularPath,
            react: reactPath,
            diff: diffPath,
          },
        };

        await writeFile(
          join(outDir, `${stem}.json`),
          `${JSON.stringify(report, null, 2)}\n`
        );

        reports.push(report);

        console.info(
          `[${report.status}] ${stem}: angular=${angularDecoded.width}x${angularDecoded.height} react=${reactDecoded.width}x${reactDecoded.height} changed=${comparison?.totalChangedPixels ?? 'n/a'} unreviewed=${comparison?.unreviewedChangedPixels ?? 'n/a'}`
        );
      }
    }
  } finally {
    await codec.close();
    await angularContext.close();
    await reactContext.close();
    await browser.close();
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    angularOrigin,
    reactOrigin,
    totalPairs: reports.length,
    failedPairs,
    environment,
    pairs: reports.map((report) => ({
      ...report,
      reviewedRegionCount: report.reviewedRegions.length,
    })),
  };

  await writeFile(
    join(outDir, 'report.json'),
    `${JSON.stringify(summary, null, 2)}\n`
  );

  if (failedPairs > 0) {
    process.exitCode = 1;
  }
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runCli().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
