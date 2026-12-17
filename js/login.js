import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const errorMessage = document.getElementById('error-msg');
    const loginButton = document.getElementById('login-btn');

    const setLoading = (isLoading) => {
        loginButton.disabled = isLoading;
        loginButton.innerHTML = isLoading
            ? 'Entrando... <i class="ph ph-spinner ph-spin"></i>'
            : 'Entrar <i class="ph ph-sign-in"></i>';
    };

    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        errorMessage.style.display = 'none';
        setLoading(true);

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: emailInput.value,
                password: passwordInput.value,
            });
            if (error) throw error;
            window.location.replace('admin.html');
        } catch (error) {
            console.error('Unable to sign in:', error);
            errorMessage.textContent = 'E-mail ou senha incorretos.';
            errorMessage.style.display = 'block';
        } finally {
            setLoading(false);
        }
    });

    supabase.auth.getSession().then(({ data: { session }, error }) => {
        if (error) {
            console.error('Unable to check session:', error);
            return;
        }
        if (session) window.location.replace('admin.html');
    }).catch((error) => {
        console.error('Unable to check session:', error);
    });
});
