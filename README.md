# WhatsApp Game Builder MVP

Producto: **Configuro en web → ejecuto en WhatsApp**.

Este MVP permite:

- Crear un juego desde un panel web simple.
- Guardar preguntas y opciones.
- Activar el juego.
- Generar un código de inicio tipo `start_abc123`.
- Recibir respuestas por WhatsApp usando un webhook de Twilio.
- Mantener una sesión por usuario.
- Enviar la próxima pregunta automáticamente.

## Instalar

```bash
npm install
cp .env.example .env
npm run dev
```

Abre:

```text
http://localhost:3000
```

## Probar local sin Twilio

Puedes crear juegos desde el navegador. Si no configuras Twilio, el servidor imprime los mensajes en consola.

## Conectar con Twilio WhatsApp Sandbox

1. Crea cuenta en Twilio.
2. Activa WhatsApp Sandbox.
3. Usa ngrok:

```bash
npm install ngrok
npx ngrok http 3000
```

4. En Twilio Sandbox configura el webhook de mensajes entrantes:

```text
https://TU-NGROK.ngrok-free.app/webhook/whatsapp
```

5. Copia tus credenciales en `.env`.

## Flujo de prueba

Envía por WhatsApp:

```text
start_ID_DEL_JUEGO
```

Luego responde con:

```text
1
```

o

```text
2
```

## Próximos pasos

- Cambiar JSON por constructor visual de preguntas.
- Añadir edición de juegos.
- Añadir botones interactivos.
- Guardar en Firebase o PostgreSQL.
- Crear reportes de respuestas.
