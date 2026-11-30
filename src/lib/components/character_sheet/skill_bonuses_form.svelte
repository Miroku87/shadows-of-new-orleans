<script lang="ts">
	import type { PublicCharacter } from "$lib/types/character";
	import { Card, CardBody, Input } from "@sveltestrap/sveltestrap";
	import { SKILL_LABELS, VALID_SKILL_KEYS } from "$lib/utils/skills";
	import { capitalize } from "$lib/utils/strings";

	interface Props {
		character_info: PublicCharacter;
		disabled?: boolean;
	}

	let { character_info = $bindable(), disabled = false }: Props = $props();

	/**
	 * Updates the total when bonus changes
	 */
	const updateTotal = (skill_key: string) => {
		const typed_key = skill_key as keyof typeof character_info.skills_set;
		const skill = character_info.skills_set[typed_key];
		skill.total = skill.value + skill.bonus;
	};
</script>

<div class="skills-grid">
	{#each VALID_SKILL_KEYS as skill_key}
		<Card class="skill-card">
			<CardBody>
				<div class="skill-name">{capitalize(SKILL_LABELS[skill_key])}</div>
				<Input
					type="number"
					bind:value={character_info.skills_set[skill_key].bonus}
					{disabled}
					placeholder="0"
					oninput={() => updateTotal(skill_key)}
					class="skill-bonus-input" />
			</CardBody>
		</Card>
	{/each}
</div>

<style>
	.skills-grid {
		display: flex;
		flex-wrap: wrap;
		align-content: stretch;
		gap: 1rem;
		width: 100%;
		margin-top: 1rem;
	}

	:global(.skill-card) {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		transition: box-shadow 0.2s ease;
		border: 1px solid var(--line);
		background-color: var(--surface-raised);
		text-align: center;
		flex: 1 1 auto;
		min-width: min-content;
	}

	:global(.skill-card:hover) {
		box-shadow: var(--shadow-panel);
	}

	:global(.skill-card .skill-name) {
		font-family: var(--font-ui);
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--ink-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: 0.5rem;
	}

	:global(.skill-card .skill-bonus-input) {
		font-size: 1.25rem;
		font-weight: 600;
		text-align: center;
		max-width: 100px;
	}
</style>
