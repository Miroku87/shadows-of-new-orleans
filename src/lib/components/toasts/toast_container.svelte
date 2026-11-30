<script lang="ts">
	import { Toast, ToastBody, Icon } from '@sveltestrap/sveltestrap';
	import { toastsManager } from '$lib/managers/toasts_manager.svelte';

	const toasts = $derived(toastsManager.getToasts());

	const getIconName = (type: string): string => {
		switch (type) {
			case 'success': return 'check-circle-fill';
			case 'error': return 'x-circle-fill';
			case 'warning': return 'exclamation-triangle-fill';
			case 'info': return 'info-circle-fill';
			default: return 'info-circle-fill';
		}
	};

	const getColorClass = (type: string): string => {
		switch (type) {
			case 'success': return 'text-success';
			case 'error': return 'text-danger';
			case 'warning': return 'text-warning';
			case 'info': return 'text-info';
			default: return 'text-info';
		}
	};
</script>

<div class="toast-container">
	{#each toasts as toast (toast.id)}
		<Toast isOpen={true} class="toast-notification">
			<ToastBody>
				<Icon name={getIconName(toast.type)} class="me-2 {getColorClass(toast.type)}" />
				{toast.message}
			</ToastBody>
		</Toast>
	{/each}
</div>

<style>
	.toast-container {
		position: fixed;
		top: 70px;
		right: 20px;
		z-index: 1050;
		display: flex;
		flex-direction: column;
		gap: 10px;
		pointer-events: none;
	}

	:global(.toast-notification) {
		min-width: 300px;
		pointer-events: auto;
	}
</style>
