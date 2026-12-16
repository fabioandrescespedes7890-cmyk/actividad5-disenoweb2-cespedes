# Actividad 5 – Diseño Web II: Inventario de Ferretería con chat de Ollama (IA local)

Aplicación web de inventario para productos de ferretería (herramientas, pinturas, fijaciones, fontanería, electricidad, etc.) construida con **Vue 3 + Vite**, con **IA local (Ollama)** integrada en un componente de chat que conoce el inventario real.

Los datos se guardan en `localStorage`, por lo que la app funciona por completo sin servidor de base de datos.

---

## 1. Proyecto base elegido y enlace al repositorio original

- **Proyecto base:** `inventario-computacion` — una app de inventario (CRUD de productos, estadísticas, búsqueda y sugerencias de compra con IA local) de la que partí para crear esta versión.
- **Repositorio original:** es un **repositorio privado del curso**, por lo que no está disponible públicamente. La referencia al proyecto base se conserva en el historial de Git (commit *«Proyecto base: aplicación de inventario de ferretería con Vue 3 y Vite»*).
- **Modificación principal del dominio:** todo el contenido se adaptó de *computación* a *ferretería* (categorías: herramientas, pinturas, fijaciones, fontanería, electricidad, jardinería…), y se agregó la integración con Ollama (Actividad 5).
- **Repositorio de esta actividad:** <https://github.com/fabioandrescespedes7890-cmyk/actividad5-disenoweb2-cespedes>

---

## 2. Modelo de Ollama utilizado

| Elemento | Valor |
| --- | --- |
| Modelo | **`qwen2.5-coder:1.5b`** (1.5 parámetros, cuantización por defecto, ~986 MB) |
| Versión del runtime | **Ollama `0.40.21`** (`ollama --version`) |
| Familia | Qwen 2.5 (responde rápido, sin razonamiento largo) |

Comando para descargarlo:

```bash
ollama pull qwen2.5-coder:1.5b
```

Verificación:

```bash
ollama list            # debe aparecer qwen2.5-coder:1.5b
curl http://localhost:11434/api/tags
```

> El componente lista los modelos instalados con `GET /api/tags` y deja elegir cualquier otro modelo descargado (por ejemplo `ollama pull llama3.2`).

---

## 3. Instrucciones de ejecución

### 3.1 Iniciar Ollama

```bash
ollama serve
```

En Linux con el servicio instalado, Ollama suele arrancar solo; si no:

```bash
sudo systemctl start ollama      # o: ollama serve
sudo systemctl status ollama     # comprobar que está activo
```

Comprobar que responde en `http://127.0.0.1:11434`:

```bash
curl http://localhost:11434/api/tags
```

### 3.2 Iniciar el proyecto Vue

```bash
npm install     # solo la primera vez
npm run dev
```

Abrir **http://localhost:5173** (también desde otro dispositivo de la red: `http://<IP-de-la-PC>:5173`).

### 3.3 Build y preview (opcional)

```bash
npm run build
npm run preview   # también en el puerto 5173
```

### 3.4 Producción con NGINX (opcional, puerto 8080)

1. `npm run build`
2. Copiar `nginx.conf` a `/etc/nginx/conf.d/inventario-ferreteria.conf` y ajustar el `root` a la carpeta `dist`.
3. `sudo nginx -t && sudo systemctl reload nginx`
4. Abrir el puerto 8080 en el firewall si aplica.

> **Nota:** el proxy de Vite (`/ollama`) solo existe en `npm run dev` y `npm run preview`. Si sirves la app con NGINX hay que agregar un `location /ollama/ { proxy_pass http://127.0.0.1:11434/; }` equivalente.

---

## 4. Descripción de la integración con la API de Ollama

### 4.1 Cómo se realiza la llamada a la API

El navegador **nunca** habla con `localhost:11434` directamente: Vite actúa de proxy. En `vite.config.js` se agregó:

```js
const ollamaProxy = {
  '/ollama': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/ollama/, ''),
    headers: { origin: 'http://localhost' },
  },
}
```

y ese objeto se inyecta en `server.proxy` y `preview.proxy`. Así la app hace `fetch('/ollama/api/chat')` y Vite reenvía a `http://127.0.0.1:11434/api/chat`.

Dos llamadas a la API:

1. **`GET /ollama/api/tags`** → lista los modelos instalados para llenar el `<select>` y detectar si Ollama está disponible (`loadModels()` al montar el componente, y con el botón «Reconectar»).
2. **`POST /ollama/api/chat`** con `stream: true` → mensaje en **streaming NDJSON**. Cada línea del cuerpo es un JSON con un fragmento de respuesta; se lee con `res.body.getReader()` + `TextDecoder` y se va concatenando al último mensaje.

El **system prompt** incluye el contexto real del inventario (generado por `inventoryContext()`): cada producto con `nombre | categoría | marca | Bs precio | Stock`, más la lista de productos con stock bajo de las sugerencias de compra. Además se le indica al modelo que responda en español, en bolivianos y que solo use esos datos.

### 4.2 Componente creado y componentes modificados

| Archivo | Tipo de cambio |
| --- | --- |
| `src/components/OllamaChat.vue` | **Creado.** Componente completo del chat (template, lógica y estados). |
| `src/App.vue` | **Modificado.** Importa `OllamaChat` y lo renderiza dentro de la columna del inventario: `<OllamaChat :products="products" :suggestions="purchaseSuggestions" />`. |
| `vite.config.js` | **Modificado.** Proxy `/ollama` → `127.0.0.1:11434` en `server` y `preview`. |
| `src/style.css` | **Modificado.** Bloque de estilos del chat (ver sección 5). |

### 4.3 Estados manejados (`ref` dentro de `OllamaChat.vue`)

| Estado | Propósito |
| --- | --- |
| `models` | Lista de nombres de modelos que devuelve `/api/tags`. |
| `selectedModel` | Modelo elegido en el `<select>`; se preselecciona uno de respuesta rápida (`qwen2.5`, `llama`, `mistral`, `phi`). |
| `ollamaOk` | `null` = verificando, `true` = Ollama disponible, `false` = no responde. |
| `messages` | Historial `{ role, content, thinking }`; el último mensaje va vacío y se rellena con cada token. |
| `userInput` | Texto del campo de entrada. |
| `isLoading` | Bloquea el formulario y muestra el botón «Detener». |
| `errorMessage` | Mensajes de error (servicio caído, sin modelos, respuesta vacía, etc.). |
| `messagesBox` | `ref` del div de mensajes para el auto-scroll (`scrollTop = scrollHeight`). |
| `abortController` | Permite abortar la petición en curso con el botón «Detener». |

Además se manejan: consultas rápidas (`QUICK_PROMPTS`), etiqueta de estado (`statusLabel`, calculada con `computed`) y limpieza del chat (`clearChat`).

---

## 5. Modificaciones visuales

El chat se integró al diseño existente reutilizando **las mismas variables CSS** del proyecto (`--border`, `--radius`, `--surface`, `--surface-soft`, `--accent`, `--accent-soft`, `--success`, `--danger`, `--shadow`, `--text-h`, `--text-muted`), de modo que comparte paleta, tipografía y radios con el resto de paneles:

- **Tarjeta contenedora** `.ollama-chat`: mismo borde/redondeado/sombra que los paneles `.panel`, con `margin-top: 24px` para separarla de las sugerencias de compra.
- **Encabezado** con *badge* «Ollama local» (píldora en mayúsculas con `--accent-soft`) y **indicador de estado** con punto de color: verde (`--success`) cuando conecta, rojo (`--danger`) si Ollama no está, con texto *«Ollama no disponible (inicia: ollama serve)»*.
- **Toolbar** con `<select>` de modelo, botón «Reconectar» y «Limpiar chat», usando los botones genéricos `.btn btn--ghost btn--sm` ya existentes.
- **Chips de preguntas rápidas** `.ollama-chip`: píldoras con el color de acento, deshabilitadas mientras carga o si no hay modelo.
- **Zona de mensajes** con scroll propio (`max-height: 340px`, `min-height: 150px`), borde redondeado y fondo `--surface-soft`; **burbujas** alineadas a la derecha para el usuario (fondo `--accent`, texto blanco) y a la izquierda para la IA, con etiqueta de rol en mayúsculas.
- **Razonamiento del modelo** en un `<details>` plegable (no ensucia la conversación) y texto `pre-wrap` para conservar saltos de línea.
- **Formulario** inferior con input flex + botón `.btn--primary` «Enviar» / `.btn--danger` «Detener», con foco usando `box-shadow: 0 0 0 3px var(--accent-soft)` (mismo estilo que los inputs del formulario de productos).
- **Errores** en una franja `--danger-soft` con `role="alert"`, coherente con los avisos `.notice` de la app.
- **Responsive:** todos los bloques usan `flex-wrap`, así se adapta a pantallas chicas sin reglas de media query nuevas.
- Accesibilidad: `aria-labelledby` en la sección, `aria-live="polite"` en los mensajes y clases `sr-only` para las etiquetas ocultas.

---

## 6. Dificultades encontradas y cómo se resolvieron

1. **Ollama devolvía `403 Forbidden` (CORS).** Al abrir la app por la IP de la máquina (`http://10.x.x.x:5173`), el header `Origin` llegaba con esa IP y Ollama lo rechazaba. **Solución:** no llamar a `11434` desde el navegador, sino usar el **proxy de Vite** (`/ollama`) forzando `origin: http://localhost` en las cabeceras reenviadas. Así funciona igual por `localhost` que por IP, sin configurar CORS en Ollama.
2. **Respuestas que «se cortaban» o no llegaban completas.** El streaming de Ollama es NDJSON y el `fetch` entrega los datos en *chunks* arbitrarios: una línea JSON puede partirse entre dos lecturas. **Solución:** acumular todo en un `buffer`, dividir por `\n`, dejar la última línea incompleta para la siguiente vuelta e ignorar los `JSON.parse` que fallan.
3. **El modelo tardaba en mostrar el texto** (modelos con «razonamiento» largo tipo qwen3). **Solución:** preferir en la preselección modelos de respuesta directa (`qwen2.5|llama|mistral|phi`), limitar la respuesta con `options.num_predict: 600` y mostrar el razonamiento en un `<details>` mientras el texto llega.
4. **Ollama apagado o sin modelos:** la app no debe romperse. **Solución:** estado triestado `ollamaOk` (`null/true/false`) con etiqueta de conexión en vivo, mensaje de error con el comando exacto a ejecutar (`ollama serve` / `ollama pull llama3.2`) y botón «Reconectar» que reintenta `loadModels()`.
5. **Confusión de puertos entre la base y esta actividad:** el README/base hablaba del 8080 (NGINX) y el dev server quedó en **5173**. **Solución:** unificar documentación: desarrollo en 5173 (con proxy a Ollama) y 8080 reservado para NGINX en producción, dejando asentado que en NGINX hay que replicar el `location /ollama`.
6. **El chat debía conocer el inventario sin exponer datos por fuera.** **Solución:** construir el `system prompt` en el cliente con `inventoryContext()` (productos + sugerencias de compra), de modo que todo se procesa en local: **sin servicios externos ni envío de datos a internet**.

---

## Estructura del proyecto

- `src/composables/useProducts.js` — CRUD de productos, persistencia en `localStorage` e IA local (`getPurchaseSuggestions`).
- `src/components/ProductForm.vue` — Formulario de alta/edición con categorías de ferretería.
- `src/components/ProductList.vue` — Tabla de inventario con badges de stock.
- `src/components/PurchaseSuggestions.vue` — Sugerencias de compra de la IA local.
- `src/components/OllamaChat.vue` — **Chat con Ollama (Actividad 5).**
- `src/App.vue` — Layout, estadísticas, búsqueda, avisos y montaje del chat.
- `vite.config.js` — Puerto 5173, `host: '0.0.0.0'` y proxy `/ollama` → `127.0.0.1:11434`.
- `nginx.conf` — Configuración de NGINX para servir `dist/` en el puerto 8080.
