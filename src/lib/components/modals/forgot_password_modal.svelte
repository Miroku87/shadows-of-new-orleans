<script lang="ts">
	// Project: shadows-of-new-orleans
	//
	// Author(s): Andrea Silvestri
	//
	// Date: 2026-01-31
	//

	import { Form, FormGroup, Input, Button, Alert } from '@sveltestrap/sveltestrap';
	import type { ModalContext } from '$lib/types/view';
	import type { ForgotPasswordRequest, ForgotPasswordResponse } from '$lib/types/auth';

	interface Props {
		modal_context: ModalContext<void>;
	}

	let { modal_context }: Props = $props();

	let email = $state('');
	let is_loading = $state(false);
	let error_message = $state('');
	let success_message = $state('');

	/**
	 * Handle form submission for forgot password request
	 */
	const handleSubmit = async (event: Event) => {
		event.preventDefault();

		error_message = '';
		success_message = '';

		if (!email) {
			error_message = "L'indirizzo email è richiesto.";
			return;
		}

		is_loading = true;

		try {
			const request_body: ForgotPasswordRequest = { email };

			const response = await fetch('/api/auth/forgot-password', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(request_body)
			});

			const data: ForgotPasswordResponse = await response.json();

			if (response.ok && data.success) {
				success_message = data.message;
				email = '';
			} else {
				error_message = data.message || 'Si è verificato un errore. Riprova più tardi.';
			}
		} catch (error) {
			console.error('[ForgotPasswordModal] Error:', error);
			error_message = 'Si è verificato un errore di rete. Riprova più tardi.';
		} finally {
			is_loading = false;
		}
	};

	/**
	 * Handle modal close
	 */
	const handleClose = () => {
		modal_context.reject();
	};
</script>

<div class="forgot-password-modal">
	<div class="modal-header">
		<h5 class="modal-title">Recupera Password</h5>
		<button type="button" class="btn-close" aria-label="Close" onclick={handleClose}></button>
	</div>

	<div class="modal-body">
		{#if success_message}
			<Alert color="success" dismissible>
				{success_message}
			</Alert>
		{/if}

		{#if error_message}
			<Alert color="danger" dismissible>
				{error_message}
			</Alert>
		{/if}

		<p class="mb-3">
			Inserisci il tuo indirizzo email per ricevere una nuova password.
		</p>

		<Form onsubmit={handleSubmit}>
			<FormGroup>
				<label for="email">Indirizzo Email</label>
				<Input
					type="email"
					id="email"
					bind:value={email}
					placeholder="esempio@email.com"
					disabled={is_loading}
					required
				/>
			</FormGroup>

			<div class="d-flex flex-wrap justify-content-center gap-2 mt-4">
				<Button color="secondary" onclick={handleClose} disabled={is_loading}>
					Annulla
				</Button>
				<Button color="primary" type="submit" disabled={is_loading}>
					{#if is_loading}
						<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
						Invio in corso...
					{:else}
						Invia nuova password
					{/if}
				</Button>
			</div>
		</Form>

		{#if success_message}
			<div class="mt-3 text-muted small">
				<strong>Nota:</strong> Controlla anche la cartella spam se non ricevi l'email entro pochi minuti.
			</div>
		{/if}
	</div>
</div>

<style>
	.forgot-password-modal {
		min-height: 200px;
	}

	.spinner-border {
		width: 1rem;
		height: 1rem;
	}
</style>
