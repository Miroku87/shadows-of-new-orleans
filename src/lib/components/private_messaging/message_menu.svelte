<script lang="ts">
	import type { PrivateMessage } from '$lib/types/private_messages';
	import { Dropdown, DropdownMenu, DropdownToggle, DropdownItem, Icon } from '@sveltestrap/sveltestrap';

	interface Props {
		message: PrivateMessage;
		onreply?: (message: PrivateMessage) => void;
		onreport?: (message: PrivateMessage) => void;
	}

	const { message, onreply, onreport }: Props = $props();
</script>

<Dropdown direction="down">
	<DropdownToggle color="link" size="sm" class="p-0">
		<Icon name="three-dots-vertical" />
	</DropdownToggle>

	<DropdownMenu>
		{#if onreply}
			<DropdownItem onclick={() => onreply(message)}>
				<Icon name="reply" class="me-2" />
				Rispondi
			</DropdownItem>
		{/if}

		{#if onreport}
			<DropdownItem onclick={() => onreport(message)}>
				<Icon name="flag" class="me-2" />
				Segnala
			</DropdownItem>
		{/if}
	</DropdownMenu>
</Dropdown>

<style>
	:global(.dropdown-toggle::after) {
		display: none;
	}
</style>
