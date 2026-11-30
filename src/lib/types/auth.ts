
export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegistrationRequest {
    email: string;
    password: string;
    character_name: string;
    rules_accepted: boolean;
    age_accepted: boolean;
}

export interface RegistrationResponse {
    success: boolean;
    message?: string;
    character_id?: number;
    requires_verification?: boolean;
}

export interface ChangePasswordRequest {
    current_password: string;
    new_password: string;
    confirm_password: string;
}

export interface ChangePasswordResponse {
    success: boolean;
    message: string;
    sessions_invalidated?: number;
}

export interface ForgotPasswordRequest {
    email: string;
}

export interface ForgotPasswordResponse {
    success: boolean;
    message: string;
}

export interface ResendVerificationRequest {
    email: string;
}

export interface ResendVerificationResponse {
    success: boolean;
    message: string;
}

export interface VerifyEmailRequest {
    token: string;
}

export interface VerifyEmailResponse {
    success: boolean;
    message: string;
}
