import type { Notification } from "$lib/types/intex";

/**
 * Singleton to manage the state of the whole application
 */
class AppStateManager {
    private static instance: AppStateManager;

    public message: Notification | null = $state(null);
    public is_loading: boolean = $state(true);
    public is_authenticated: boolean = $state(false);
    public menu_collapsed: boolean = $state(false);
    public is_mobile: boolean = $state(false);

    private constructor() {
        // Initialize is_mobile and menu_collapsed based on screen size
        if (typeof window !== "undefined") {
            this.is_mobile = window.innerWidth < 768;
            this.menu_collapsed = this.is_mobile;

            // Listen for window resize
            window.addEventListener("resize", () => {
                const was_mobile = this.is_mobile;
                this.is_mobile = window.innerWidth < 768;

                // If switching from desktop to mobile or vice versa, adjust menu state
                if (was_mobile !== this.is_mobile) {
                    this.menu_collapsed = this.is_mobile;
                }
            });
        }
    }

    /**
     * Toggle menu collapsed state
     */
    toggleMenu = () => {
        this.menu_collapsed = !this.menu_collapsed;
    }

    static getInstance = (): AppStateManager => {
        if (!AppStateManager.instance) {
            AppStateManager.instance = new AppStateManager();
        }
        return AppStateManager.instance;
    }
}

export const appStateManager = AppStateManager.getInstance();
