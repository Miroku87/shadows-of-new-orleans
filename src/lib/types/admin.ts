import type { Role } from './character';

export interface LoginLockState {
	is_active: boolean;
	allow_masters: boolean;
	allowed_character_ids: number[];
	start_at: Date;
	reopen_at: Date | null;
	locked_by: number;
	created_at: Date;
}

export interface LoginLockRequest {
	allow_masters: boolean;
	allowed_character_ids: number[];
	start_at: string;
	reopen_at: string | null;
}

export interface LoginLockResponse {
	is_active: boolean;
	allow_masters: boolean;
	allowed_character_ids: number[];
	start_at: string;
	reopen_at: string | null;
	locked_by: number;
	created_at: string;
}

export interface LoginLockPublicInfo {
	is_locked: boolean;
	start_at: string | null;
	reopen_at: string | null;
}

export interface LoginAllowedResult {
	allowed: boolean;
	lock: LoginLockState | null;
}
