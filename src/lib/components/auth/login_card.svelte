<script lang="ts">
    import { Nav, NavItem, NavLink } from "@sveltestrap/sveltestrap";
    import Frame from "$components/ui/frame.svelte";
    import LoginForm from "$components/auth/login_form.svelte";
    import RegisterForm from "$components/auth/register_form.svelte";
    import { modalsManager } from "$lib/managers/modals_manager.svelte";

    interface Props {
        onLoginSuccess?: () => void;
        onRegisterSuccess?: () => void;
    }

    const { onLoginSuccess, onRegisterSuccess }: Props = $props();

    let active_tab = $state("login");

    const handleRegisterSuccess = () => {
        active_tab = "login";
        onRegisterSuccess?.();
    };
</script>

<Frame class="mt-5">
    <Nav pills class="justify-content-center mb-4">
        <NavItem>
            <NavLink active={active_tab === "login"} onclick={() => (active_tab = "login")}>
                Login
            </NavLink>
        </NavItem>
        <NavItem>
            <NavLink
                active={active_tab === "register"}
                onclick={() => (active_tab = "register")}>
                Registrati
            </NavLink>
        </NavItem>
        <NavItem>
            <NavLink onclick={() => modalsManager.openModal("game_manual", "xl")}>
                Leggi il Manuale
            </NavLink>
        </NavItem>
    </Nav>
    {#if active_tab === "login"}
        <LoginForm {onLoginSuccess} onRegisterClicked={() => (active_tab = "register")} />
    {:else}
        <RegisterForm onRegisterSuccess={handleRegisterSuccess} />
    {/if}
</Frame>
