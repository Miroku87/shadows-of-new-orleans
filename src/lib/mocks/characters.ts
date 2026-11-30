// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-20
//

// @ts-nocheck - Mock data, IDs should come from database
import type { PublicCharacter, PrivateCharacter, CharacterAbility } from '$lib/types/character';
import { NetworthRich } from '$lib/types/character';

export const mockPublicCharacter: PublicCharacter = {
  id: 1,
  name: 'John Doe',
  role: 'admin',
  profile_image: 'https://i.pinimg.com/736x/8a/06/6e/8a066e4a81c04057f3f2c1164ab27358.jpg',
  race: 'vampiro',
  sub_race: 'succube',
  status: 'pending_approval',
  experience: 100,
  public_background: `<style>body{color:white;}</style><audio controls="true" preload="none" controlslist="nodownload" autoplay><source src="https://cdn.freesound.org/previews/790/790674_5674468-lq.mp3" type="audio/mpeg"><source src="https://cdn.freesound.org/previews/790/790674_5674468-lq.ogg" type="audio/ogg"></audio><br>
I am a <b>admin</b><br>Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.`,
  public_master_notes: `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.`,
  skills_set: {
    strength: 5,
    dexterity: 10,
    constitution: 9,
    intelligence: 5,
    temperament: 5,
    charisma: 10,
    spark: 1
  },
  abilities: {
    race_at_birth: [],
    race: [],
    common: [],
    flaws: []
  },
  owned_items: [],
}

export const mockPrivateCharacter: PrivateCharacter = {
  ...mockPublicCharacter,
  email: 'john.doe@example.com',
  networth: NetworthRich,
  status: 'draft',
  abilities: {
    race_at_birth: [],
    race: [],
    common: [],
    flaws: []
  },
  private_background: `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam,
eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.
Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit,
sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.
Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit,
sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem. Ut enim ad minima veniam,
quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi consequatur?
Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur,
vel illum qui dolorem eum fugiat quo voluptas nulla pariatur?`,
  private_master_notes: `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam,
eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.
Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit,
sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.
Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit,
sed quia non numquam eius modi tempora incidunt ut labore et dolore magnam aliquam quaerat voluptatem. Ut enim ad minima veniam,
quis nostrum exercitationem ullam corporis suscipit laboriosam, nisi ut aliquid ex ea commodi consequatur?
Quis autem vel eum iure reprehenderit qui in ea voluptate velit esse quam nihil molestiae consequatur,
vel illum qui dolorem eum fugiat quo voluptas nulla pariatur?`,
  last_xp_spent_at: new Date('2024-01-01T00:00:00') as Date,
  last_login_at: new Date('2024-01-01T00:00:00') as Date,
  created_at: new Date('2024-01-01T00:00:00') as Date,
  updated_at: new Date('2024-01-01T00:00:00') as Date,
}
