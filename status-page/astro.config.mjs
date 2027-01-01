import {defineConfig} from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

function fixBuildRollupInput() {
	return {
		name: 'fix-build-rollup-input',
		enforce: 'post',
		configEnvironment(name, options) {
			if (name === 'ssr' && !options.build?.rollupOptions?.input) {
				return {
					build: {
						rollupOptions: {
							input: {index: 'virtual:cloudflare/worker-entry'},
						},
					},
				};
			}
		},
	};
}

export default defineConfig({
	output: 'server',
	adapter: cloudflare({prerenderEnvironment: 'node'}),
	vite: {
		plugins: [fixBuildRollupInput()],
		optimizeDeps: {
			exclude: ['cookie'],
		},
		environments: {
			ssr: {
				optimizeDeps: {
					exclude: ['cookie'],
				},
			},
		},
	},
});
