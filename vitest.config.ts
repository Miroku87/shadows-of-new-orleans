import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		environment: 'node',
		include: ['tests/**/*.{test,spec}.{js,ts}'],
		exclude: ['node_modules/**', 'build/**', '.svelte-kit/**'],
		globals: true,
		setupFiles: ['tests/setup.ts'],
		watch: false,
	},
	resolve: {
		alias: {
			'$lib': new URL('./src/lib', import.meta.url).pathname,
			'$app': new URL('./node_modules/@sveltejs/kit/src/runtime/app', import.meta.url).pathname
		},
		conditions: ['browser']
	},
});