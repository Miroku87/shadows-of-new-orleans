# Database Setup & Migration Guide

## Overview

This project uses **Drizzle ORM** with **MySQL** for database management. The database supports:
- **Migrations** - Version-controlled schema evolution
- **Seeding** - Automatic data population
- **Type Safety** - Full TypeScript integration

## Quick Start

### 1. Environment Setup
Create a `.env` file with your database credentials:

```bash
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=shadows_of_new_orleans
DB_CONNECTION_LIMIT=10
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Setup Database
```bash
# Complete setup (migrations + seed data)
npm run db:setup

# Or step by step:
npm run db:migrate  # Run migrations only
npm run db:seed     # Seed data only
```

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run db:setup` | Complete database setup (migrations + seeding) |
| `npm run db:migrate` | Run database migrations only |
| `npm run db:seed` | Seed database with initial data only |
| `npm run db:reset` | **⚠️ DANGER** - Reset database completely |
| `npm run db:generate` | Generate new migrations from schema changes |
| `npm run db:studio` | Open Drizzle Studio (database browser) |

## Database Schema

### Core Tables
- **`characters`** - Character information
- **`character_skills`** - Character skills (normalized)
- **`character_items`** - Character inventory
- **`character_abilities`** - Character-ability relationships

### Ability System
- **`abilities`** - Ability definitions
- **`ability_races`** - Race restrictions
- **`ability_sub_races`** - Sub-race restrictions
- **`ability_skills_modified`** - Skill modifications
- **`ability_requirements`** - Ability prerequisites

## Migration Workflow

### Creating New Migrations

1. **Modify Schema**: Update `src/lib/database/schema.ts`
2. **Generate Migration**:
   ```bash
   npm run db:generate
   ```
3. **Review Generated SQL**: Check `drizzle/migrations/` folder
4. **Apply Migration**:
   ```bash
   npm run db:migrate
   ```

### Example Schema Change
```typescript
// src/lib/database/schema.ts
export const characters = mysqlTable('characters', {
  // ... existing fields
  profile_image: varchar('profile_image', { length: 255 }), // NEW FIELD
});
```

Then run `npm run db:generate` to create the migration.

## Using the ORM

### Import and Setup
```typescript
import { database_connection, CharacterRepository, AbilityRepository } from '$lib/database';

// Initialize connection
database_connection.initialize({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'password',
  database: 'shadows_of_new_orleans'
});

// Use repositories
const character_repo = new CharacterRepository();
const ability_repo = new AbilityRepository();
```

### Examples

#### Get Character
```typescript
// Public character data
const public_character = await character_repo.getPublicCharacterById(1);

// Private character data (includes email, private notes, etc.)
const private_character = await character_repo.getPrivateCharacterById(1);
```

#### Query Abilities
```typescript
// Get all abilities for a vampire
const vampire_abilities = await ability_repo.getAbilitiesForCharacter('vampiro', 'incubo');

// Search abilities
const combat_abilities = await ability_repo.getAbilities({
  type: 'active',
  search: 'combat',
  limit: 10
});

// Get flaws
const flaws = await ability_repo.getFlaws();
```

## Project Structure

```
src/lib/database/
├── schema.ts                 # Drizzle schema definitions
├── connection.ts             # Database connection manager
├── migrate.ts               # Migration utilities
├── repositories/            # Data access layer
│   ├── character-repository.ts
│   └── ability-repository.ts
├── mappers/                 # DB ↔ TypeScript mapping
│   ├── character-mapper.ts
│   └── ability-mapper.ts
└── index.ts                 # Public API exports

drizzle/
├── migrations/              # SQL migration files
└── meta/                   # Migration metadata

scripts/
└── db-setup.ts             # Database management script
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_HOST` | `localhost` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | *(empty)* | MySQL password |
| `DB_NAME` | `shadows_of_new_orleans` | Database name |
| `DB_CONNECTION_LIMIT` | `10` | Connection pool limit |

## Development Tips

### Reset Database
If you need to start fresh:
```bash
npm run db:reset
```
⚠️ **Warning**: This completely destroys and recreates the database!

### Database Browser
Explore your database visually:
```bash
npm run db:studio
```
Opens Drizzle Studio at `https://local.drizzle.studio`

### Type Safety
All database operations are fully typed:
```typescript
// ✅ Fully typed
const character = await character_repo.getCharacterByName('Miroku');
if (character) {
  console.log(character.skills_set.charisma); // TypeScript knows this exists
}
```

## Troubleshooting

### Connection Issues
1. Check `.env` file exists and has correct credentials
2. Ensure MySQL server is running
3. Verify database exists: `CREATE DATABASE shadows_of_new_orleans;`

### Migration Errors
1. Check SQL syntax in generated migration files
2. Ensure no data conflicts (foreign key constraints)
3. Use `npm run db:reset` for clean slate (development only)

### Type Errors
1. Regenerate types: `npm run db:generate`
2. Restart TypeScript server in your IDE
3. Check schema definitions match actual database structure