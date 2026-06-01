# Agente WhatsApp para Ventas — Guía de Configuración

## Qué hace este agente

Atiende clientes por WhatsApp de forma automática:
- Da la bienvenida y pregunta el nombre del cliente
- Muestra el catálogo de productos por categorías
- Enseña detalles y precios de cada producto
- Gestiona un carrito de compras
- Notifica al dueño cuando hay un lead listo para cerrar
- Maneja promociones activas

---

## Pasos para ponerlo en marcha

### 1. Instalar dependencias

```bash
cd "agente whatsapp"
npm install
```

### 2. Configurar variables de entorno

Copia `.env.example` a `.env` y llena los datos:

```bash
copy .env.example .env
```

Edita `.env`:
- `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN` → desde https://console.twilio.com
- `TWILIO_WHATSAPP_NUMBER` → el número sandbox de Twilio (whatsapp:+14155238886)
- `BUSINESS_OWNER_PHONE` → tu número para recibir notificaciones (whatsapp:+521234567890)
- `BUSINESS_NAME` → nombre de tu negocio

### 3. Exponer el servidor (desarrollo)

```bash
# Terminal 1 — inicia el servidor
npm run dev

# Terminal 2 — expone al internet para Twilio
npm run tunnel
```

Copia la URL que te da localtunnel (ej: `https://abc123.loca.lt`).

### 4. Configurar Twilio Sandbox

1. Ve a https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn
2. En "Sandbox Settings", pega tu URL + `/webhook` en "WHEN A MESSAGE COMES IN"
3. Método: HTTP POST

### 5. Unirte al Sandbox

Envía `join <palabra-sandbox>` al número +1 415 523 8886 desde tu WhatsApp.

---

## Personalizar el catálogo

Edita `src/data/catalogo.json` para cambiar productos, precios y promociones.

## Personalizar el flujo de ventas

El flujo completo está en `src/flows/flujoVentas.js`. Cada estado tiene su propio handler.

---

## Para producción

- Reemplaza el almacenamiento en memoria por Redis o una base de datos
- Usa la API oficial de WhatsApp Business (Meta) en lugar del sandbox de Twilio
- Despliega en Railway, Render o cualquier VPS
- Configura HTTPS y valida la firma de Twilio en el webhook
