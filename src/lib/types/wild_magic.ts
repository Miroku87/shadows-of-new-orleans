export interface WildMagicEffect {
	id: number;
	roll_number: number;
	description: string;
	created_at: Date;
	updated_at: Date;
}

export interface WildMagicEffectInput {
	roll_number: number;
	description: string;
}
