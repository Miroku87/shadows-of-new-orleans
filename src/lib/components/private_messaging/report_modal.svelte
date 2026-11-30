<script lang="ts">
	import type { PrivateMessage } from '$lib/types/private_messages';
	import type { ModalContext } from '$lib/types/view';
	import { privateMessagingManager } from '$lib/managers/private_messaging_manager.svelte';
	import { toastsManager } from '$lib/managers/toasts_manager.svelte';
	import { MIN_REPORT_REASON_LENGTH, MAX_REPORT_REASON_LENGTH } from '$lib/config/private_messaging';
	import { Button, Input, Label, FormGroup, ModalBody, ModalFooter, ModalHeader } from '@sveltestrap/sveltestrap';
	import { Icon } from '@sveltestrap/sveltestrap';

	interface Props {
		message: PrivateMessage;
		modal_context: ModalContext<void>;
	}

	let { message, modal_context }: Props = $props();

	let reason = $state('');
	let is_loading = $state(false);

	// Format message date
	const formatDate = (date: Date): string => {
		const d = new Date(date);
		return d.toLocaleString('it-IT');
	};

	// Validate form
	const validate = (): string | null => {
		if (reason.length < MIN_REPORT_REASON_LENGTH) {
			return `Motivo minimo ${MIN_REPORT_REASON_LENGTH} caratteri`;
		}
		if (reason.length > MAX_REPORT_REASON_LENGTH) {
			return `Motivo massimo ${MAX_REPORT_REASON_LENGTH} caratteri`;
		}
		return null;
	};

	// Handle submit
	const handleSubmit = async () => {
		const validation_error = validate();
		if (validation_error) {
			toastsManager.showToast(validation_error, 'warning', 4000);
			return;
		}

		is_loading = true;

		try {
			await privateMessagingManager.reportMessage(message.id, reason);
			toastsManager.showToast('Segnalazione inviata', 'success', 3000);
			modal_context.resolve(undefined);
		} catch (err) {
			toastsManager.showToast('Errore nella segnalazione', 'error', 4000);
			console.error('Error reporting message:', err);
		} finally {
			is_loading = false;
		}
	};

	// Handle close
	const handleClose = () => {
		modal_context.reject();
	};

	// Truncate message for display
	const truncate = (text: string, length: number): string => {
		return text.length > length ? text.substring(0, length) + '...' : text;
	};
</script>

<ModalHeader toggle={handleClose}>Segnala Messaggio</ModalHeader>

<ModalBody>
	<!-- Message preview -->
	<div class="report-message-preview">
		<small class="report-message-preview-label">Messaggio segnalato:</small>

		<p class="report-message-preview-sender">
			<strong>{message.sender.name}</strong>
		</p>

		<p class="report-message-preview-text">
			{truncate(message.message, 200)}
		</p>

		<small class="report-message-preview-date">
			{formatDate(message.created_at)}
		</small>
	</div>

	<!-- Reason field -->
	<FormGroup>
		<Label for="reason">Motivo della segnalazione *</Label>

		<textarea
			id="reason"
			class="form-control"
			class:is-invalid={reason.length > MAX_REPORT_REASON_LENGTH}
			placeholder="Descrivi il motivo della segnalazione..."
			bind:value={reason}
			maxlength={MAX_REPORT_REASON_LENGTH}
			rows="4"
			disabled={is_loading}>
		</textarea>

		<small class="report-reason-char-count">
			<span>Minimo {MIN_REPORT_REASON_LENGTH} caratteri</span>
			<span>{reason.length} / {MAX_REPORT_REASON_LENGTH}</span>
		</small>

		{#if reason.length < MIN_REPORT_REASON_LENGTH}
			<small class="report-reason-error">
				Campo obbligatorio
			</small>
		{/if}
	</FormGroup>

	<!-- Info -->
	<div class="report-info">
		<small class="report-info-text">
			<Icon name="info-circle" class="me-2" />
			La segnalazione sarà revisionata dai moderatori
		</small>
	</div>
</ModalBody>

<ModalFooter>
	<Button color="secondary" outline onclick={handleClose} disabled={is_loading}>
		Annulla
	</Button>

	<Button
		color="danger"
		onclick={handleSubmit}
		disabled={reason.length < MIN_REPORT_REASON_LENGTH || is_loading}
	>
		{#if is_loading}
			<Icon name="hourglass-split" class="me-2" />
			Invio...
		{:else}
			<Icon name="flag" class="me-2" />
			Segnala
		{/if}
	</Button>
</ModalFooter>

<style>
	.report-message-preview {
		background-color: var(--ground-deep);
		border: var(--stroke-hairline) solid var(--line);
		padding: 1rem;
		border-radius: var(--radius-sm);
		margin-bottom: 1.5rem;
	}

	.report-message-preview-label {
		color: var(--bs-secondary);
	}

	.report-message-preview-sender {
		margin: 0.5rem 0 0 0;
	}

	.report-message-preview-text {
		margin: 0.5rem 0 0 0;
		font-size: 0.875rem;
	}

	.report-message-preview-date {
		color: var(--bs-secondary);
		display: block;
		margin-top: 0.5rem;
	}

	.report-reason-char-count {
		color: var(--bs-secondary);
		display: flex;
		justify-content: space-between;
		margin-top: 0.5rem;
	}

	.report-reason-error {
		color: var(--bs-danger);
		display: block;
		margin-top: 0.25rem;
	}

	.report-info {
		background-color: var(--info-tint);
		padding: 0.75rem 1rem;
		border-radius: var(--radius-sm);
		margin-top: 1rem;
		border: var(--stroke-hairline) solid var(--info);
	}

	.report-info-text {
		color: var(--info);
	}

	:global(textarea) {
		resize: vertical;
		min-height: 4rem;
	}
</style>
