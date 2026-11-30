// Project: shadows-of-new-orleans
//
// Author(s): Andrea Silvestri
//
// Date: 2026-01-31
//

/**
 * Generates the HTML email template for password reset
 * @param new_password - The newly generated password
 * @param login_url - URL to the login page (optional)
 * @returns HTML string for the email
 */
export const getPasswordResetEmailTemplate = (
    new_password: string,
    login_url: string = 'https://shadowsofneworleans.it/login'
): string => {
    return `
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Password - Shadows of New Orleans</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f4f4f4;
        }
        .container {
            background-color: #ffffff;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            padding-bottom: 20px;
            border-bottom: 2px solid #8b0000;
            margin-bottom: 30px;
        }
        .header h1 {
            color: #8b0000;
            margin: 0;
            font-size: 28px;
        }
        .header p {
            color: #666;
            margin: 5px 0 0 0;
            font-size: 14px;
        }
        .content {
            margin-bottom: 30px;
        }
        .password-box {
            background-color: #f8f9fa;
            border: 2px solid #8b0000;
            border-radius: 6px;
            padding: 20px;
            margin: 25px 0;
            text-align: center;
        }
        .password-box p {
            margin: 0 0 10px 0;
            color: #666;
            font-size: 14px;
        }
        .password {
            font-family: 'Courier New', Courier, monospace;
            font-size: 24px;
            font-weight: bold;
            color: #8b0000;
            letter-spacing: 2px;
            word-break: break-all;
        }
        .warning {
            background-color: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .warning p {
            margin: 0;
            color: #856404;
            font-size: 14px;
        }
        .button {
            display: inline-block;
            padding: 12px 30px;
            background-color: #8b0000;
            color: #ffffff;
            text-decoration: none;
            border-radius: 5px;
            font-weight: bold;
            text-align: center;
            margin: 20px 0;
        }
        .button:hover {
            background-color: #a00000;
        }
        .footer {
            border-top: 1px solid #ddd;
            padding-top: 20px;
            margin-top: 30px;
            text-align: center;
            color: #666;
            font-size: 12px;
        }
        .instructions {
            background-color: #e8f4f8;
            border-left: 4px solid #17a2b8;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .instructions p {
            margin: 0 0 10px 0;
            color: #0c5460;
            font-size: 14px;
        }
        .instructions p:last-child {
            margin-bottom: 0;
        }
        .instructions strong {
            color: #0c5460;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🌙 Shadows of New Orleans</h1>
            <p>Recupero Password</p>
        </div>

        <div class="content">
            <p>Ciao,</p>

            <p>Hai richiesto il reset della tua password per il tuo account di <strong>Shadows of New Orleans</strong>.</p>

            <div class="password-box">
                <p>La tua nuova password è:</p>
                <div class="password">${new_password}</div>
            </div>

            <div class="warning">
                <p><strong>⚠️ Importante:</strong> Per motivi di sicurezza, ti consigliamo di cambiare questa password dopo aver effettuato il login.</p>
            </div>

            <div class="instructions">
                <p><strong>Come procedere:</strong></p>
                <p>1. Clicca sul pulsante qui sotto per accedere alla pagina di login</p>
                <p>2. Inserisci la tua email e la nuova password fornita sopra</p>
                <p>3. Una volta loggato, vai nelle Impostazioni per cambiare la password</p>
            </div>

            <div style="text-align: center;">
                <a href="${login_url}" class="button">Vai al Login</a>
            </div>

            <p style="margin-top: 30px; font-size: 14px; color: #666;">
                Se non hai richiesto questo reset, ignora questa email. La tua vecchia password è stata sostituita,
                quindi se non sei stato tu a fare la richiesta, contatta immediatamente l'amministratore.
            </p>
        </div>

        <div class="footer">
            <p>Questo è un messaggio automatico, per favore non rispondere a questa email.</p>
            <p>&copy; 2026 Shadows of New Orleans. Tutti i diritti riservati.</p>
        </div>
    </div>
</body>
</html>
`;
};

/**
 * Generates the plain text version of the password reset email
 * @param new_password - The newly generated password
 * @param login_url - URL to the login page (optional)
 * @returns Plain text string for the email
 */
export const getPasswordResetEmailPlainText = (
    new_password: string,
    login_url: string = 'https://shadowsofneworleans.it/login'
): string => {
    return `
SHADOWS OF NEW ORLEANS
Recupero Password

Ciao,

Hai richiesto il reset della tua password per il tuo account di Shadows of New Orleans.

La tua nuova password è: ${new_password}

IMPORTANTE: Per motivi di sicurezza, ti consigliamo di cambiare questa password dopo aver effettuato il login.

Come procedere:
1. Vai alla pagina di login: ${login_url}
2. Inserisci la tua email e la nuova password fornita sopra
3. Una volta loggato, vai nelle Impostazioni per cambiare la password

Se non hai richiesto questo reset, ignora questa email. La tua vecchia password è stata sostituita,
quindi se non sei stato tu a fare la richiesta, contatta immediatamente l'amministratore.

---
Questo è un messaggio automatico, per favore non rispondere a questa email.
© 2026 Shadows of New Orleans. Tutti i diritti riservati.
`;
};

/**
 * Generates the HTML email template for email verification
 * @param verification_link - The verification URL with token
 * @param character_name - The character's name
 * @returns HTML string for the email
 */
export const getVerificationEmailTemplate = (
    verification_link: string,
    character_name: string
): string => {
    return `
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verifica Email - Shadows of New Orleans</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f4f4f4;
        }
        .container {
            background-color: #ffffff;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            padding-bottom: 20px;
            border-bottom: 2px solid #8b0000;
            margin-bottom: 30px;
        }
        .header h1 {
            color: #8b0000;
            margin: 0;
            font-size: 28px;
        }
        .header p {
            color: #666;
            margin: 5px 0 0 0;
            font-size: 14px;
        }
        .content {
            margin-bottom: 30px;
        }
        .button {
            display: inline-block;
            padding: 15px 40px;
            background-color: #8b0000;
            color: #ffffff;
            text-decoration: none;
            border-radius: 5px;
            font-weight: bold;
            text-align: center;
            margin: 20px 0;
            font-size: 16px;
        }
        .button:hover {
            background-color: #a00000;
        }
        .link-box {
            background-color: #f8f9fa;
            border: 1px solid #ddd;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
            word-break: break-all;
        }
        .link-box p {
            margin: 0 0 10px 0;
            color: #666;
            font-size: 13px;
        }
        .link-box a {
            color: #8b0000;
            font-size: 12px;
        }
        .info {
            background-color: #e8f4f8;
            border-left: 4px solid #17a2b8;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .info p {
            margin: 0;
            color: #0c5460;
            font-size: 14px;
        }
        .footer {
            border-top: 1px solid #ddd;
            padding-top: 20px;
            margin-top: 30px;
            text-align: center;
            color: #666;
            font-size: 12px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🌙 Shadows of New Orleans</h1>
            <p>Verifica Email</p>
        </div>

        <div class="content">
            <p>Ciao <strong>${character_name}</strong>,</p>

            <p>Benvenuto in <strong>Shadows of New Orleans</strong>! Per completare la registrazione, devi verificare il tuo indirizzo email.</p>

            <p>Clicca sul pulsante qui sotto per verificare la tua email:</p>

            <div style="text-align: center;">
                <a href="${verification_link}" class="button">Verifica Email</a>
            </div>

            <div class="link-box">
                <p><strong>Il pulsante non funziona?</strong> Copia e incolla questo link nel tuo browser:</p>
                <a href="${verification_link}">${verification_link}</a>
            </div>

            <div class="info">
                <p><strong>💡 Suggerimento:</strong> Se non trovi questa email, controlla la cartella spam o posta indesiderata.</p>
            </div>

            <p style="margin-top: 30px; font-size: 14px; color: #666;">
                Se non hai creato un account su Shadows of New Orleans, puoi ignorare questa email in tutta sicurezza.
            </p>
        </div>

        <div class="footer">
            <p>Questo è un messaggio automatico, per favore non rispondere a questa email.</p>
            <p>&copy; 2026 Shadows of New Orleans. Tutti i diritti riservati.</p>
        </div>
    </div>
</body>
</html>
`;
};

/**
 * Generates the plain text version of the email verification email
 * @param verification_link - The verification URL with token
 * @param character_name - The character's name
 * @returns Plain text string for the email
 */
export const getVerificationEmailPlainText = (
    verification_link: string,
    character_name: string
): string => {
    return `
SHADOWS OF NEW ORLEANS
Verifica Email

Ciao ${character_name},

Benvenuto in Shadows of New Orleans! Per completare la registrazione, devi verificare il tuo indirizzo email.

Clicca sul link qui sotto per verificare la tua email:
${verification_link}

SUGGERIMENTO: Se non trovi questa email, controlla la cartella spam o posta indesiderata.

Se non hai creato un account su Shadows of New Orleans, puoi ignorare questa email in tutta sicurezza.

---
Questo è un messaggio automatico, per favore non rispondere a questa email.
© 2026 Shadows of New Orleans. Tutti i diritti riservati.
`;
};
