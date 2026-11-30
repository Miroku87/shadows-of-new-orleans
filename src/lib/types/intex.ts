
export type NotificationType = "error"
    | "warning"
    | "info"
    | "success"
    | "confirm"

export interface Notification {
    text: string;
    type: NotificationType;
    title?: string;
}