import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),

	onwarn: (warning, handler) => {
		if (warning.code === 'state_referenced_locally') return;
		handler(warning);
	},

	kit: {
		adapter: adapter({
			// Only externalize native modules
			external: ['bcrypt']
		}),

		alias: {
			$components: './src/lib/components',
			$config: './src/lib/config',
			$routes: './src/routes',
			$styles: './src/styles',
			$types: '.svelte-kit/types/src/routes/$types',
		},
	},
};

export default config;
