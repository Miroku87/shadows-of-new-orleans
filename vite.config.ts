import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import type { LogLevel, RollupLog, LogOrStringHandler } from 'rollup';
import { resolve } from 'path';

const unusedExternalImportCode = 'UNUSED_EXTERNAL_IMPORT';
const dndKitSvelteModule = '@dnd-kit-svelte/svelte';

/**
 * Drops the false-positive unused import warning from @dnd-kit-svelte (it does use the import),
 * forwarding every other log. Uses onLog because SvelteKit replaces any user onwarn.
 */
const onBuildLog = (level: LogLevel, log: RollupLog, handler: LogOrStringHandler) => {
	const is_dnd_kit_false_positive =
		log.code === unusedExternalImportCode && (log.ids ?? []).some((id) => id.includes(dndKitSvelteModule));
	if (is_dnd_kit_false_positive) return;
	handler(level, log);
};

export default defineConfig({
	plugins: [sveltekit()],
	resolve: {
		alias: {
			$components: resolve('./src/components'),
		}
	},
	build: {
		rollupOptions: {
			onLog: onBuildLog
		}
	},
	ssr: {
		// Force these packages to be bundled (not external)
		noExternal: ['@lucia-auth/adapter-drizzle', 'drizzle-orm', 'lucia']
	},
	optimizeDeps: {
		// Exclude problematic dependencies from pre-bundling
		exclude: ['bcrypt']
	}
});
