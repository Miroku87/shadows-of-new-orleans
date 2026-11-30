/** A single section extracted from the game manual headings */
export interface ManualSection {
	id: string;
	title: string;
	level: number;
}

/** The complete processed manual data returned by the API */
export interface GameManualData {
	sections: ManualSection[];
	html: string;
	fetched_at: string;
}
