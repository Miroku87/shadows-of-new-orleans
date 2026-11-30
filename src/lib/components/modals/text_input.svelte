<script lang="ts">
	import { Button, ModalBody, ModalFooter, ModalHeader, Input, FormGroup, Label } from "@sveltestrap/sveltestrap";
	import type { ModalContext } from "$lib/types/view";

	interface Props {
		title: string;
		label: string;
		placeholder: string;
		min_length: number;
		max_length: number;
		initial_value?: string;
		modal_context: ModalContext<string>;
	}

	const { title, label, placeholder, min_length, max_length, initial_value = '', modal_context }: Props = $props();

	let value = $state('');
	let error_message = $state('');

	$effect(() => {
		value = initial_value;
	});

	/**
	 * Validate input length
	 */
	const validate = (): boolean => {
		const trimmed = value.trim();
		if (trimmed.length < min_length) {
			error_message = `Minimo ${min_length} caratteri richiesti`;
			return false;
		}
		if (value.length > max_length) {
			error_message = `Massimo ${max_length} caratteri`;
			return false;
		}
		error_message = '';
		return true;
	};

	/**
	 * Handle confirm action
	 */
	const handleConfirm = () => {
		if (validate()) {
			modal_context.resolve(value.trim());
		}
	};

	/**
	 * Handle cancel action
	 */
	const handleCancel = () => {
		modal_context.reject();
	};

	/**
	 * Handle Enter key press
	 */
	const handleKeyPress = (event: KeyboardEvent) => {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			handleConfirm();
		}
	};
</script>

<ModalHeader toggle={handleCancel}>{title}</ModalHeader>

<ModalBody>
	<FormGroup>
		<Label for="text-input">{label}</Label>
		<Input
			id="text-input"
			type="text"
			bind:value
			{placeholder}
			maxlength={max_length}
			invalid={error_message.length > 0}
			onkeypress={handleKeyPress}
		/>
		<div class="d-flex justify-content-between mt-1">
			<small class="text-danger">{error_message}</small>
			<small class="text-muted">{value.length}/{max_length}</small>
		</div>
	</FormGroup>
</ModalBody>

<ModalFooter>
	<Button color="secondary" onclick={handleCancel}>Annulla</Button>
	<Button color="primary" onclick={handleConfirm}>Conferma</Button>
</ModalFooter>