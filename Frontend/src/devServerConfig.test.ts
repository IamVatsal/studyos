// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import config from '../vite.config.js';

type ViteFactory = () => { server: { hmr: boolean; watch: unknown } };
const factory = config as unknown as ViteFactory;
const original = process.env.DISABLE_HMR;

afterEach(() => {
  if (original === undefined) delete process.env.DISABLE_HMR;
  else process.env.DISABLE_HMR = original;
});

describe('vite dev server config', () => {
  it('enables HMR and watching by default', () => {
    delete process.env.DISABLE_HMR;
    expect(factory().server).toEqual({ hmr: true, watch: {} });
  });

  it('disables HMR and file watching in AI Studio mode', () => {
    process.env.DISABLE_HMR = 'true';
    expect(factory().server).toEqual({ hmr: false, watch: null });
  });
});
