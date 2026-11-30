import { json, error } from '@sveltejs/kit';
import { AbilityRepository } from '$lib/database';
import type { RequestHandler } from './$types';

const abilities_repo = new AbilityRepository();

export const GET: RequestHandler = async ({ url }) => {
	try {
		const type = url.searchParams.get('type');

		switch (type) {
			case 'races_list':
				const races = await abilities_repo.getRaces();
				return json(races);

			case 'sub_races_list':
				const sub_races = await abilities_repo.getSubRaces();
				return json(sub_races);

			default:
				const all_data = {
					races_list: await abilities_repo.getRaces(),
					sub_races_list: await abilities_repo.getSubRaces(),
				};
				return json(all_data);
		}
	} catch (err) {
		console.error('Error fetching data:', err);
		return error(500, 'Internal server error');
	}
};