<div class="alert alert-info">
    <p>
        In questa sezione puoi scrivere il background del tuo personaggio che sarà visibile a tutti
        i giocatori.
        <br />
        È importante tenere a mente che le dimensioni dello spazio disponibile possono variare a seconda
        del dispositivo, quindi, in caso di HTML, usate pratiche di design responsive.
    </p>

    <h6>Cosa è consentito:</h6>
    <ul>
        <li>
            <strong>Video</strong>
            senza audio all'avvio:
            <code>&lt;video muted&gt;</code>
        </li>
        <li>
            <strong>Audio</strong>
            che non partono automaticamente (senza
            <code>autoplay</code>
            )
        </li>
        <li>
            <strong>CSS inline</strong>
            tramite attributo
            <code>style</code>
            :
            <br />
            <code>&lt;p style="color: red; font-weight: bold;"&gt;</code>
            <br />
            <code>&lt;div style="margin: 10px; background-color: #f0f0f0;"&gt;</code>
        </li>
        <li>
            Tag HTML base: <code>&lt;strong&gt;</code>
            ,
            <code>&lt;em&gt;</code>
            ,
            <code>&lt;ul&gt;</code>
            ,
            <code>&lt;li&gt;</code>
            ,
            <code>&lt;p&gt;</code>
            ,
            <code>&lt;div&gt;</code>
            , etc.
        </li>
    </ul>

    <h6>Cosa NON è consentito:</h6>
    <ul class="mb-0">
        <li>
            <code>&lt;iframe&gt;</code>
            - nessun iframe esterno
        </li>
        <li>
            <code>&lt;script&gt;</code>
            - nessun JavaScript
        </li>
        <li>
            <code>&lt;style&gt;</code>
            - usa solo CSS inline
        </li>
        <li>
            <code>&lt;a href&gt;</code>
            - nessun link esterno
        </li>
    </ul>
    <p>In nessun modo è consentito eseguire codice JavaScript.</p>
</div>
