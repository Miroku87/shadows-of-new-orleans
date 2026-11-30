import type { ModalElement, ModalSize, ModalContext } from "$lib/types/view";

interface ModalRegistration {
    loader: () => Promise<any>;
    has_custom_body?: boolean;
}

const COMPONENTS_REGISTRY: Partial<Record<ModalElement, ModalRegistration>> = {
    'character_sheet': {
        loader: () => import('$components/character_sheet/character_sheet.svelte').then(m => m.default)
    },
    'characters_list': {
        loader: () => import('$components/characters_list/characters_list.svelte').then(m => m.default)
    },
    'board': {
        loader: () => import('$components/board/board.svelte').then(m => m.default),
        has_custom_body: true
    },
    'settings': {
        loader: () => import('$components/settings/settings.svelte').then(m => m.default)
    },
    'confirmation': {
        loader: () => import('$components/modals/confirmation_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'select_ability': {
        loader: () => import('$components/modals/select_ability.svelte').then(m => m.default),
        has_custom_body: true
    },
    'select_characters': {
        loader: () => import('$components/modals/select_characters.svelte').then(m => m.default),
        has_custom_body: true
    },
    'select_items': {
        loader: () => import('$components/modals/select_items.svelte').then(m => m.default),
        has_custom_body: true
    },
    'fullimage': {
        loader: () => import('$components/modals/fullimage.svelte').then(m => m.default),
        has_custom_body: true
    },
    'chat_room_location_info': {
        loader: () => import('$components/location/location_info.svelte').then(m => m.default),
        has_custom_body: true
    },
    'private_messages': {
        loader: () => import('$components/private_messaging/private_messaging_container.svelte').then(m => m.default)
    },
    'report_message': {
        loader: () => import('$components/private_messaging/report_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'text_input': {
        loader: () => import('$components/modals/text_input.svelte').then(m => m.default),
        has_custom_body: true
    },
    'forgot_password': {
        loader: () => import('$components/modals/forgot_password_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'weather_override': {
        loader: () => import('$components/modals/weather_override.svelte').then(m => m.default),
        has_custom_body: true
    },
    'abilities_manager': {
        loader: () => import('$components/abilities_manager/abilities_manager.svelte').then(m => m.default),
        has_custom_body: true
    },
    'rules': {
        loader: () => import('$components/modals/rules_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'admin_tools': {
        loader: () => import('$components/modals/admin_tools/admin_tools.svelte').then(m => m.default),
        has_custom_body: true
    },
    'admin_force_logout': {
        loader: () => import('$components/modals/admin_tools/force_logout_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'admin_login_lock': {
        loader: () => import('$components/modals/admin_tools/login_lock_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'admin_wild_magic': {
        loader: () => import('$components/modals/admin_tools/wild_magic_manager.svelte').then(m => m.default),
        has_custom_body: true
    },
    'edit_board_message': {
        loader: () => import('$components/board/edit_board_message_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
    'download_chat': {
        loader: () => import('$components/modals/download_chat.svelte').then(m => m.default),
        has_custom_body: true
    },
    'game_manual': {
        loader: () => import('$components/modals/game_manual_modal.svelte').then(m => m.default),
        has_custom_body: true
    },
}

export interface ModalInfo {
    modal: ModalElement;
    size: ModalSize;
    component: any;
    props?: Record<string, unknown>;
    has_custom_body?: boolean;
}

interface ModalPromiseHandlers {
    resolve: (value: any) => void;
    reject: () => void;
}

/**
 * Singleton modals manager for handling modals state and promise-based data return
 */
class ModalsManager {
    private static instance: ModalsManager;

    private open_modals: Partial<ModalInfo>[] = $state([]);
    private loaded_components: Partial<Record<ModalElement, any>> = {};
    private promise_handlers: Map<ModalElement, ModalPromiseHandlers> = new Map();

    private constructor() { }

    static getInstance = (): ModalsManager => {
        if (!ModalsManager.instance) {
            ModalsManager.instance = new ModalsManager();
        }
        return ModalsManager.instance;
    }

    /**
     * Open a modal and return a promise that resolves with data when the modal is submitted
     * or rejects when the modal is cancelled
     */
    openModal = async <T = unknown>(
        name: ModalElement,
        size: ModalSize = "md",
        props?: Record<string, unknown>
    ): Promise<T> => {
        if (this.open_modals.find(info => info.modal === name)) {
            throw new Error(`Modal ${name} is already open`);
        }
        const registration = COMPONENTS_REGISTRY[name];
        if (!registration) {
            throw new Error(`Modal ${name} is not registered`);
        }

        // Load component if not already loaded
        if (!this.loaded_components[name]) {
            this.loaded_components[name] = await registration.loader();
        }

        // Create promise that will be resolved/rejected when modal closes
        const promise = new Promise<T>((resolve, reject) => {
            this.promise_handlers.set(name, { resolve, reject });
        });

        // Create modal context to pass to component
        const context: ModalContext<T> = {
            resolve: (data: T) => this.resolveModal(name, data),
            reject: () => this.rejectModal(name)
        };

        // Add modal to open list with context in props
        // has_custom_body is read from the registration
        this.open_modals.push({
            modal: name,
            size,
            props: { ...props, modal_context: context },
            has_custom_body: registration.has_custom_body
        });

        return promise;
    }

    /**
     * Resolve a modal's promise with data and close it
     */
    resolveModal = <T = unknown>(name: ModalElement, data: T) => {
        const handlers = this.promise_handlers.get(name);
        if (handlers) {
            handlers.resolve(data);
            this.promise_handlers.delete(name);
        }
        this.open_modals = this.open_modals.filter(info => info.modal !== name);
    }

    /**
     * Reject a modal's promise and close it
     */
    rejectModal = (name: ModalElement) => {
        const handlers = this.promise_handlers.get(name);
        if (handlers) {
            handlers.reject();
            this.promise_handlers.delete(name);
        }
        this.open_modals = this.open_modals.filter(info => info.modal !== name);
    }

    /**
     * Close a modal without resolving or rejecting (rejects by default)
     */
    closeModal = (name: ModalElement) => {
        this.rejectModal(name);
    }

    getOpenModals = (): ModalInfo[] => {
        let out: ModalInfo[] = [];
        this.open_modals.forEach(info => {
            if (!info.modal || !info.size) return;
            out.push({
                modal: info.modal,
                component: this.loaded_components[info.modal],
                size: info.size,
                props: info.props,
                has_custom_body: info.has_custom_body
            });
        });

        return out;
    }
}

export const modalsManager = ModalsManager.getInstance();
