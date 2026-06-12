# Notary Blockchain MVP

Fase 1 MVP basada en el PRD: contrato Solidity, servidor Express, endpoints para certificar y verificar documentos.

Pasos rápidos:

1. Instalar dependencias:

```bash
npm install
```

2. Levantar una red local de Hardhat (en otra terminal):

```bash
npx hardhat node
```

3. Desplegar el contrato en la red local:

```bash
npm run deploy:local
```

Copiar la dirección desplegada y pegar en `.env` como `CONTRACT_ADDRESS`.

4. Iniciar el servidor:

```bash
npm run dev
```

5. Abrir el frontend en el navegador:

```bash
http://127.0.0.1:3000
```

Google OAuth:
- Configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_CALLBACK_URL` en tu `.env`.
- Añade `http://127.0.0.1:3000/auth/google/callback` como URI de redirección autorizada en Google Cloud Console.
- En el frontend, haz clic en "Iniciar con Google" para iniciar sesión.

Endpoints principales:
- `POST /auth/register` → registrar usuario; envía JSON `{ "email":"...", "password":"...", "role":"user" }` o `"role":"notary"` con `adminKey`.
- `POST /auth/login` → iniciar sesión y recibir JWT.
- `GET /auth/me` → recuperar usuario actual.
- `POST /documents` multipart/form-data con campo `file` → registra el hash en la blockchain. Solo roles `notary`.
- `GET /documents` → lista documentos registrados (requiere auth).
- `POST /documents/verify` multipart/form-data con campo `file` o JSON `{ "hash": "..." }` → devuelve si existe en contrato y metadatos.

Frontend y roles:
- Abre `http://127.0.0.1:3000` para usar el panel de login/registro.
- Registra un usuario con rol `notary` usando el `NOTARY_ADMIN_KEY` de `.env` para poder certificar documentos.
- Usuarios normales pueden verificar hashes y ver la lista de documentos registrados.

Notas:
- Para simplificar el MVP usamos SQLite local; en producción cambiar a PostgreSQL.
- Ver `contracts/Notary.sol` y `scripts/deploy.js`.
