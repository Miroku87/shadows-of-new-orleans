/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ChatRoomSidebar from '$lib/components/chat/chat_room_sidebar.svelte';
import type { PrivateCharacter } from '$lib/types/character';
import { characterManager } from '$lib/managers/character_manager.svelte';
import type { Location } from '$lib/types/locations';

describe('ChatRoomSidebar Component', () => {
  const mock_location: Location = {
    id: 1,
    location_group_id: null,
    handle: 'test-location',
    name: 'Test Location',
    description: 'A test location',
    image_url: null,
    map_x: null,
    map_y: null,
    type: 'public',
    max_message_length: 5000,
    created_at: new Date(),
    updated_at: new Date()
  };

  const mock_character: PrivateCharacter = {
    id: 1,
    name: 'Test Player',
    role: 'player',
    is_master: false,
    is_admin: false,
    race: 'umano',
    sub_race: null,
    networth: 'borghese',
    real_age: 25,
    apparent_age: 25,
    email: 'test@test.com',
    private_background: null,
    private_master_notes: null,
    last_login_at: null,
    last_xp_spent_at: null,
    created_at: new Date(),
    updated_at: new Date(),
    status: 'approved',
    public_background: null,
    hair_color: null,
    eyes_color: null,
    height: null,
    public_master_notes: null,
    experience: 0,
    available_to_play: true,
    skills_set: {
      strength: { value: 0, bonus: 0, total: 0 },
      dexterity: { value: 0, bonus: 0, total: 0 },
      constitution: { value: 0, bonus: 0, total: 0 },
      intelligence: { value: 0, bonus: 0, total: 0 },
      temperament: { value: 0, bonus: 0, total: 0 },
      charisma: { value: 0, bonus: 0, total: 0 },
      spark: { value: 0, bonus: 0, total: 0 }
    },
    profile_image: null,
    profile_thumbnail: null,
    abilities: {
      race_at_birth: [],
      race: [],
      common: [],
      flaws: []
    },
    owned_items: []
  };

  let get_character_spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    get_character_spy = vi.spyOn(characterManager, 'getCharacter');
    get_character_spy.mockReturnValue(mock_character);

    // Mock computedStyleMap which is not implemented in jsdom (used by {@attach mobileHandleReady})
    Element.prototype.computedStyleMap = vi.fn(() => new Map([['display', { toString: () => 'none' }]])) as unknown as () => StylePropertyMapReadOnly;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

	const base_props = {
		location: mock_location,
		present_characters: [
			{
				id: 1,
				name: 'John Doe',
				profile_thumbnail: null
			},
			{
				id: 2,
				name: 'Jane Smith',
				profile_thumbnail: '/images/jane.jpg'
			},
			{
				id: 3,
				name: 'Bob Wilson',
				profile_thumbnail: null
			}
		],
		is_loading: false,
		oncharacterclick: vi.fn(),
		onrefresh: vi.fn(),
		onloadall: vi.fn()
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders location name', () => {
		render(ChatRoomSidebar, {
			props: base_props
		});

		expect(screen.getByText(/Test Location/i)).toBeTruthy();
	});

	it('renders list of present characters', () => {
		render(ChatRoomSidebar, {
			props: base_props
		});

		expect(screen.getByText(/John Doe/)).toBeTruthy();
		expect(screen.getByText(/Jane Smith/)).toBeTruthy();
		expect(screen.getByText(/Bob Wilson/)).toBeTruthy();
	});

	it('shows character count', () => {
		render(ChatRoomSidebar, {
			props: base_props
		});

		expect(screen.getByText(/3/)).toBeTruthy();
		expect(screen.getByText(/presenti/i)).toBeTruthy();
	});

	it('highlights current character', () => {
		const { container } = render(ChatRoomSidebar, {
			props: base_props
		});

		const character_items = container.querySelectorAll('.character-item');
		const current_character = Array.from(character_items).find((item) =>
			item.textContent?.includes('John Doe')
		);

		expect(current_character?.classList.contains('current-character')).toBe(true);
	});

	it('shows avatar placeholder for characters without thumbnail', () => {
		const { container } = render(ChatRoomSidebar, {
			props: base_props
		});

		const placeholders = container.querySelectorAll('.character-avatar-placeholder-small');
		expect(placeholders.length).toBeGreaterThan(0);
	});

	it('shows avatar image for characters with thumbnail', () => {
		render(ChatRoomSidebar, {
			props: base_props
		});

		const avatar_img = screen.getByAltText(/Jane Smith/i);
		expect(avatar_img).toBeTruthy();
		expect(avatar_img.getAttribute('src')).toBe('/images/jane.jpg');
	});

	it('calls oncharacterclick when clicking a character', () => {
		const on_character_click = vi.fn();

		render(ChatRoomSidebar, {
			props: {
				...base_props,
				oncharacterclick: on_character_click
			}
		});

		const jane_element = screen.getByText(/Jane Smith/);
		jane_element.click();

		expect(on_character_click).toHaveBeenCalledWith({
			id: 2,
			name: 'Jane Smith'
		});
	});

	it('renders empty state when no characters present', () => {
		render(ChatRoomSidebar, {
			props: {
				...base_props,
				present_characters: []
			}
		});

		expect(screen.getByText(/Nessun personaggio presente/i)).toBeTruthy();
	});

	it('shows online indicator for all present characters', () => {
		const { container } = render(ChatRoomSidebar, {
			props: base_props
		});

		const online_indicators = container.querySelectorAll('.online-indicator');
		expect(online_indicators.length).toBe(3);
	});

	it('does not show the load all history button for a player', () => {
		const { container } = render(ChatRoomSidebar, {
			props: base_props
		});

		expect(container.querySelector('.load-all-btn')).toBeNull();
	});

	it('shows the load all history button for an admin', () => {
		get_character_spy.mockReturnValue({ ...mock_character, role: 'admin', is_admin: true });

		const { container } = render(ChatRoomSidebar, {
			props: base_props
		});

		expect(container.querySelector('.load-all-btn')).not.toBeNull();
	});

	it('disables the load all history button while loading', () => {
		get_character_spy.mockReturnValue({ ...mock_character, role: 'admin', is_admin: true });

		const { container } = render(ChatRoomSidebar, {
			props: { ...base_props, is_loading: true }
		});

		const button = container.querySelector('.load-all-btn');
		expect(button?.hasAttribute('disabled')).toBe(true);
	});

	it('calls onloadall when clicking the load all history button', () => {
		get_character_spy.mockReturnValue({ ...mock_character, role: 'admin', is_admin: true });
		const on_load_all = vi.fn();

		const { container } = render(ChatRoomSidebar, {
			props: { ...base_props, onloadall: on_load_all }
		});

		const button = container.querySelector<HTMLButtonElement>('.load-all-btn');
		button?.click();

		expect(on_load_all).toHaveBeenCalledOnce();
	});
});
