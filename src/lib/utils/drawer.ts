
export interface DrawerOptions {
    element: HTMLElement;
    handler: HTMLElement;
    direction: 'up' | 'down' | 'left' | 'right';
    threshold?: number; // Percentage of element size to trigger open/close (0-100)
    start_open?: boolean;
    hint?: boolean; // Play a peek animation on init to hint the drawer is draggable
    hint_delay_ms?: number; // Delay before the hint animation starts
    external_handler?: boolean; // Handler is positioned outside the element (e.g. absolute/translated)
}

const DEFAULT_THRESHOLD = 10;
const DEFAULT_HINT_DELAY_MS = 800;
const HINT_PEEK_PX = 60;
const ANIMATION_SPEED = 0.15; // Lerp factor per frame (0-1)
const ANIMATION_EPSILON = 0.5; // Pixel threshold to consider animation complete

/** Manages touch/mouse drag to slide an element open/close */
export default class Drawer {
    private element: HTMLElement;
    private handler: HTMLElement;
    private direction: 'up' | 'down' | 'left' | 'right';
    private threshold: number;
    private external_handler: boolean;

    private is_dragging = false;
    private drag_start_pointer = 0;
    private drag_start_offset = 0;
    private current_offset = 0; // px offset from "open" position (0 = fully open)
    private max_offset = 0; // max px the element can slide (element size - handler size)
    private animation_frame: number | null = null;
    private hint_timeout: ReturnType<typeof setTimeout> | null = null;

    constructor(options: DrawerOptions) {
        this.element = options.element;
        this.handler = options.handler;
        this.direction = options.direction;
        this.threshold = options.threshold ?? DEFAULT_THRESHOLD;
        this.external_handler = options.external_handler ?? false;

        this.max_offset = this.computeMaxOffset();

        // Start closed by default
        if (!options.start_open) {
            this.current_offset = this.max_offset;
            this.applyTransform(this.current_offset);
        }

        this.handler.addEventListener('touchstart', this.startDrag, { passive: false });
        this.handler.addEventListener('mousedown', this.startDrag);

        if (options.hint) {
            const delay = options.hint_delay_ms ?? DEFAULT_HINT_DELAY_MS;
            this.hint_timeout = setTimeout(() => {
                this.hint_timeout = null;
                this.playHint();
            }, delay);
        }
    }

    /** Removes all event listeners and cancels pending animations */
    destroy = () => {
        this.handler.removeEventListener('touchstart', this.startDrag);
        this.handler.removeEventListener('mousedown', this.startDrag);
        this.removeGlobalListeners();
        if (this.animation_frame !== null) {
            cancelAnimationFrame(this.animation_frame);
            this.animation_frame = null;
        }
        if (this.hint_timeout !== null) {
            clearTimeout(this.hint_timeout);
            this.hint_timeout = null;
        }
    }

    private isHorizontal = (): boolean => {
        return this.direction === 'left' || this.direction === 'right';
    }

    /** Computes max offset: how far the element can slide while keeping the handler visible */
    private computeMaxOffset = (): number => {
        const element_size = this.isHorizontal() ? this.element.offsetWidth : this.element.offsetHeight;

        // External handler (absolute/translated outside) moves with the element, no need to reserve space
        if (this.external_handler) return element_size;

        const handler_size = this.isHorizontal() ? this.handler.offsetWidth : this.handler.offsetHeight;
        const handler_style = getComputedStyle(this.handler);

        // Account for handler margins so it stays fully visible
        const handler_margin = this.isHorizontal()
            ? parseFloat(handler_style.marginLeft) + parseFloat(handler_style.marginRight)
            : parseFloat(handler_style.marginTop) + parseFloat(handler_style.marginBottom);

        return element_size - handler_size - handler_margin;
    }

    private getPointerPosition = (event: TouchEvent | MouseEvent): number => {
        if (event instanceof TouchEvent) {
            return this.isHorizontal() ? event.touches[0].clientX : event.touches[0].clientY;
        }
        return this.isHorizontal() ? event.clientX : event.clientY;
    }

    private addGlobalListeners = () => {
        document.addEventListener('touchmove', this.onDrag, { passive: false });
        document.addEventListener('mousemove', this.onDrag);
        document.addEventListener('touchend', this.endDrag);
        document.addEventListener('mouseup', this.endDrag);
        document.addEventListener('touchcancel', this.endDrag);
    }

    private removeGlobalListeners = () => {
        document.removeEventListener('touchmove', this.onDrag);
        document.removeEventListener('mousemove', this.onDrag);
        document.removeEventListener('touchend', this.endDrag);
        document.removeEventListener('mouseup', this.endDrag);
        document.removeEventListener('touchcancel', this.endDrag);
    }

    private startDrag = (event: TouchEvent | MouseEvent) => {
        if (event.cancelable) event.preventDefault();

        // Cancel any running animation
        if (this.animation_frame !== null) {
            cancelAnimationFrame(this.animation_frame);
            this.animation_frame = null;
        }

        this.is_dragging = true;
        this.drag_start_pointer = this.getPointerPosition(event);
        this.drag_start_offset = this.current_offset;
        this.addGlobalListeners();
    }

    private endDrag = (_event: TouchEvent | MouseEvent) => {
        if (!this.is_dragging) return;
        this.is_dragging = false;
        this.removeGlobalListeners();

        // Percentage of how far the drawer moved from its starting position relative to max travel
        const drag_distance = Math.abs(this.current_offset - this.drag_start_offset);
        const drag_percentage = (drag_distance / this.max_offset) * 100;
        const was_open = this.drag_start_offset === 0;

        // If dragged past threshold, toggle state; otherwise snap back
        if (drag_percentage >= this.threshold) {
            this.animateTo(was_open ? this.max_offset : 0);
        } else {
            this.animateTo(this.drag_start_offset);
        }
    }

    private onDrag = (event: TouchEvent | MouseEvent) => {
        if (!this.is_dragging) return;
        if (event.cancelable) event.preventDefault();

        const pointer = this.getPointerPosition(event);
        const delta = pointer - this.drag_start_pointer;

        // Compute new offset based on direction
        let new_offset: number;
        if (this.direction === 'down' || this.direction === 'right') {
            // Positive direction: dragging increases offset (opens)
            new_offset = this.drag_start_offset - delta;
        } else {
            // up/left: dragging down/right increases offset (closes)
            new_offset = this.drag_start_offset + delta;
        }

        // Clamp between fully open (0) and fully closed (max_offset)
        this.current_offset = Math.max(0, Math.min(new_offset, this.max_offset));
        this.applyTransform(this.current_offset);
    }

    /** Applies the CSS transform for the given pixel offset */
    private applyTransform = (offset_px: number) => {
        const axis = this.isHorizontal() ? 'X' : 'Y';
        const sign = (this.direction === 'down' || this.direction === 'right') ? -1 : 1;
        this.element.style.transform = `translate${axis}(${sign * offset_px}px)`;
    }

    /** Plays a small peek animation to hint that the drawer is draggable */
    private playHint = () => {
        if (this.is_dragging) return;

        const peek_target = this.current_offset - HINT_PEEK_PX;
        const original = this.current_offset;

        // Animate to peek position, then back
        this.animateTo(peek_target, () => {
            this.animateTo(original);
        });
    }

    /** Animates from current_offset to target using requestAnimationFrame with lerp */
    private animateTo = (target: number, on_complete?: () => void) => {
        const step = () => {
            const distance = target - this.current_offset;

            // Close enough -- snap exactly and stop
            if (Math.abs(distance) < ANIMATION_EPSILON) {
                this.current_offset = target;
                this.applyTransform(this.current_offset);
                this.animation_frame = null;
                on_complete?.();
                return;
            }

            this.current_offset += distance * ANIMATION_SPEED;
            this.applyTransform(this.current_offset);
            this.animation_frame = requestAnimationFrame(step);
        };

        this.animation_frame = requestAnimationFrame(step);
    }
}
