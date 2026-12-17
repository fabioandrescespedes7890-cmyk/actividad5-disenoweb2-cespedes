# Actividad 5 – Diseño Web II: Inventario de Ferretería con chat de Ollama (IA local)

Aplicación web de inventario para productos de ferretería (herramientas, pinturas, fijaciones, fontanería, electricidad, etc.) construida con **Vue 3 + Vite**, con **IA local (Ollama)** integrada en un componente de chat que conoce el inventario real.

Los datos se guardan en `localStorage`, por lo que la app funciona por completo sin servidor de base de datos.

---

## 1. Proyecto base elegido y enlace al repositorio original

- **Proyecto base:** `inventario-computacion` — una app de inventario (CRUD de productos, estadísticas, búsqueda y sugerencias de compra con IA local) de la que partí para crear esta versión.
- **Repositorio original:** es un **repositorio privado del curso**, por lo que no está disponible públicamente. La referencia al proyecto base se conserva en el historial de Git (commit *«Proyecto base: aplicación de inventario de ferretería con Vue 3 y Vite»*).
- **Modificación principal del dominio:** todo el contenido se adaptó de *computación* a *ferretería* (categorías: herramientas, pinturas, fijaciones, fontanería, electricidad, jardinería…), y se agregó la integración con Ollama (Actividad 5).
- **Repositorio de esta actividad:** <https://github.com/fabioandrescespedes7890-cmyk/actividad5-disenoweb2-cespedes>

> **Nota sobre la «ñ»:** el nombre del repositorio (`actividad5-disenoweb2-cespedes`) va **sin «ñ»** porque GitHub no permite caracteres acentuados ni la «ñ» en los nombres de repositorio; es el nombre exacto que pide la tarea. En todo el resto de la documentación la palabra **diseño** se escribe correctamente **con «ñ»**.

---

## 2. Modelo de Ollama utilizado (nombre y versión) y comando para descargarlo

| Elemento | Valor |
| --- | --- |
| Modelo por defecto | **`qwen2.5-coder:1.5b`** (1.5 B de parámetros, ~986 MB; responde rápido, es el que se preselecciona) |
| Segundo modelo | **`qwen3.5:4b`** (3,3 GB) y **`qwen3.5:0.8b`** (~600 MB) de la familia Qwen 3.5 (con modo razonamiento, visible en el chat) |
| Versión del runtime | **Ollama `0.40.21`** (`ollama --version`) |
| Selector | El desplegable **«Modelo»** lista automáticamente todos los modelos instalados (`GET /api/tags`) |

Comandos para descargarlos:

```bash
ollama pull qwen2.5-coder:1.5b    # rápido, es el predeterminado del chat
ollama pull qwen3.5:4b            # más potente (requiere ~4 GB de RAM libres)
ollama pull qwen3.5:0.8b          # variante ligera de Qwen 3.5
```

Verificación:

```bash
ollama list            # deben aparecer los modelos descargados
curl http://localhost:11434/api/tags
```

> **Nota de RAM:** cada modelo se carga completo en memoria al usarlo. En una PC con poca RAM (p. ej. 4 GB) conviene `qwen2.5-coder:1.5b` o `qwen3.5:0.8b`; si el sistema mata el proceso (`llama-server ... signal: killed`), es falta de memoria. El selector sigue funcionando: basta elegir un modelo más liviano.

---

## 3. Instrucciones de ejecución: pasos para iniciar Ollama (`ollama serve`) y el proyecto Vue (`npm install`, `npm run dev`)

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

### 3.4 Producción con NGINX (puerto 8080, local y externo)

El archivo `nginx.conf` ya incluye **el proxy `/ollama` hacia Ollama**, así que detrás de NGINX el chat funciona igual que en desarrollo (es el mismo mecanismo que usa Vite).

```bash
# 1. Generar el build
npm run build

# 2. Instalar NGINX (si aún no está)
sudo apt-get install -y nginx

# 3. Publicar la configuración (ajusta el `root` si el proyecto vive en otra carpeta)
sudo cp nginx.conf /etc/nginx/conf.d/inventario-ferreteria.conf
#    root /home/live/proyectos/vue/inventario-ferreteria/dist;   ← ruta de esta entrega

# 4. Validar y recargar
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl enable nginx

# 5. Abrir el puerto en el firewall si aplica
sudo ufw allow 8080/tcp
```

URLs de acceso:

| Desde | URL |
| --- | --- |
| Local | **http://localhost:8080** |
| Externo (otro dispositivo de la red) | **http://172.25.4.218:8080** (o `http://<IP-de-la-PC>:8080`) |
| Desarrollo (Vite) | http://localhost:5173 |

Detalle de lo que hace `nginx.conf` con la IA:

```nginx
location /ollama/ {
    proxy_pass http://127.0.0.1:11434/;   # /ollama/api/chat -> /api/chat
    proxy_buffering off;                   # streaming token a token (sin esto el chat se "congela")
    proxy_read_timeout 600s;               # primera respuesta = carga del modelo en RAM
    proxy_set_header Origin "http://localhost";  # sin esto Ollama responde 403 por la IP
}
```

> **Nota:** en desarrollo el proxy lo hace Vite (`/ollama` en `vite.config.js`); en producción lo hace NGINX. El chat detecta cuál está disponible y, si faltara, intenta conexión directa a `http://localhost:11434`.

---

## 4. Descripción de la integración: cómo se realizó la llamada a la API de Ollama, qué componente se creó o modificó, y qué estados se manejaron

### 4.1 Cómo se realiza la llamada a la API

El navegador **nunca** habla con `localhost:11434` directamente: lo hace a través de un **proxy** con dos capas.

**Desarrollo (`npm run dev` / `preview`) → Vite.** En `vite.config.js` se agregó:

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

ese objeto se inyecta en `server.proxy` y `preview.proxy`. Así la app hace `fetch('/ollama/api/chat')` y Vite reenvía a `http://127.0.0.1:11434/api/chat`.

**Producción (NGINX, puerto 8080)** → el bloque `location /ollama/` de `nginx.conf` hace exactamente lo mismo (ver sección 3.4).

**Respaldo (fallback)** → si ninguno de los dos proxies responde, `OllamaChat.vue` intenta la conexión **directa** a `http://localhost:11434`. Las bases posibles están en `API_BASES` y se resuelven una sola vez en `loadModels()`, antes del primer mensaje:

```js
const API_BASES = ['/ollama', 'http://localhost:11434']
let apiBase = '/ollama'   // se actualiza con la base que responda
```

**¿Por qué forzar `Origin: http://localhost`?** Ollama devuelve `403 Forbidden` si el header `Origin` trae una IP (p. ej. `http://172.25.4.218:8080`). Como el proxy entrega la respuesta **en el mismo origen** que la página, el navegador no valida CORS; solo hay que evitar que Ollama rechace la petición por servidor.

Tres llamadas en juego:

1. **`GET /ollama/api/tags`** → lista los modelos instalados para llenar el `<select>` y detectar si Ollama está disponible (`loadModels()` al montar el componente, y con el botón «Reconectar»).
2. **`POST /ollama/api/chat`** con `stream: true` → mensaje en **streaming NDJSON**. Cada línea del cuerpo es un JSON con un fragmento de respuesta; se lee con `res.body.getReader()` + `TextDecoder` y se va concatenando al último mensaje.
3. **`OPTIONS` (preflight)** → lo responde Ollama con `204` a través del proxy; el chat no lo maneja porque ocurre solo en la capa de red.

**Opciones del request** (`body` de `POST /api/chat`):

```js
{
  model: selectedModel.value,
  stream: true,
  think: false,                        // apaga el modo razonamiento (qwen3 / qwen3.5)
  options: { num_predict: 600, num_ctx: 2048 },
}
```

- **`think: false`** → sin esto, los modelos `qwen3.5` escriben un párrafo largo de «pensamiento» en vivo antes de responder y un simple *hola* tarda muchísimo. Con `false` responden directo (probado en `qwen2.5-coder:1.5b` y `qwen3.5`, sin errores en ninguno de los dos).
- **`num_ctx: 2048`** → reduce la caché KV del modelo a la mitad; la memoria de la máquina de prueba es justa (4 GB) y esto aligera el uso de RAM sin cortar el contexto del inventario.
- **Identidad del modelo** → el *system prompt* incluye el nombre exacto de `selectedModel` con un ejemplo de respuesta («Usuario: ¿Qué modelo eres? → Soy *qwen3.5:0.8b*, una IA local de esta ferretería»), así el modelo responde correctamente su nombre en lugar de inventarse uno.
- **Chat limpio al cambiar de modelo** → un `watch(selectedModel)` borra la conversación; si no, el modelo nuevo ve en el historial la respuesta del anterior y repite su nombre (p. ej. `qwen3.5` respondiendo «soy qwen2.5-coder:1.5b»).

El **system prompt** incluye el contexto real del inventario (generado por `inventoryContext()`): cada producto con `nombre | categoría | marca | Bs precio | Stock`, más la lista de productos con stock bajo de las sugerencias de compra. Además se le indica al modelo que responda en español, en bolivianos y que solo use esos datos.

### 4.2 Componente creado y componentes modificados

| Archivo | Tipo de cambio |
| --- | --- |
| `src/components/OllamaChat.vue` | **Creado.** Componente completo del chat (template, lógica y estados). |
| `src/App.vue` | **Modificado.** Importa `OllamaChat` y lo renderiza dentro de la columna del inventario: `<OllamaChat :products="products" :suggestions="purchaseSuggestions" />`. |
| `vite.config.js` | **Modificado.** Proxy `/ollama` → `127.0.0.1:11434` en `server` y `preview`. |
| `nginx.conf` | **Modificado.** `location /ollama/` en producción: proxy a Ollama con streaming sin buffering, `Origin` forzado y timeouts. |
| `package.json` | **Modificado.** `"engines": { "node": ">=20.19" }` (requisito de Vite 8). |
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
| `apiBase` / `API_BASES` | Base de la API usada (`/ollama` o `http://localhost:11434`); se resuelve en `loadModels()` y la reutiliza `send()`. |

Además se manejan: consultas rápidas (`QUICK_PROMPTS`), etiqueta de estado (`statusLabel`, calculada con `computed`) y limpieza del chat (`clearChat`).

---

## 5. Modificaciones visuales: qué cambios se aplicaron para integrar el componente de chat al diseño existente

El chat se integró al diseño existente reutilizando **las mismas variables CSS** del proyecto (`--border`, `--radius`, `--surface`, `--surface-soft`, `--accent`, `--accent-soft`, `--success`, `--danger`, `--shadow`, `--text-h`, `--text-muted`), de modo que comparte paleta, tipografía y radios con el resto de paneles:

- **Fondo oscuro por defecto:** la paleta de `:root` se pasó a modo oscuro (fondo `#131110` grafito cálido, tarjetas `#1d1a18`, bordes `#3a342f`, texto `#e7e3de`) con `color-scheme: dark`, de modo que también los controles nativos (scrollbars, select, input) se pintan oscuros. El acento naranja de obra se subió a `#f97316` para que siga teniendo contraste sobre fondo oscuro, y se agregó `--accent-fill` (`#ea580c`) para los rellenos que llevan **texto blanco** (botón primario y burbuja del usuario), así el blanco sobre naranja no pierde legibilidad. Se eliminó el bloque `@media (prefers-color-scheme: dark)`, que forzaba una variante clara. **También existe el tema claro**, que se activa desde el botón de la cabecera (ver más abajo).
- **Tipografías:** se descargaron dos fuentes de Google Fonts y se **auto-hospedaron** en `src/assets/fonts/` (subset *latin*, que incluye todos los acentos y la «ñ»), declaradas con `@font-face` y `font-display: swap`: **Space Grotesk** para títulos (`--display`, aplicada a `h1`/`h2`/`h3`) y **Manrope** para el cuerpo (`--sans`). Al viajar dentro del proyecto (47 KB en total), la tipografía se ve igual **sin conexión a internet** y sin depender de CDNs externos.

- **Tarjeta contenedora** `.ollama-chat`: mismo borde/redondeado/sombra que los paneles `.panel`, con `margin-top: 24px` para separarla de las sugerencias de compra.
- **Encabezado** con *badge* «Ollama local» (píldora en mayúsculas con `--accent-soft`) y **indicador de estado** con punto de color: verde (`--success`) cuando conecta, rojo (`--danger`) si Ollama no está, con texto *«Ollama no disponible (inicia: ollama serve)»*.
- **Toolbar** con `<select>` de modelo, botón «Reconectar» y «Limpiar chat», usando los botones genéricos `.btn btn--ghost btn--sm` ya existentes.
- **Chips de preguntas rápidas** `.ollama-chip`: píldoras con el color de acento, deshabilitadas mientras carga o si no hay modelo.
- **Zona de mensajes** con scroll propio (`max-height: 340px`, `min-height: 150px`), borde redondeado y fondo `--surface-soft`; **burbujas** alineadas a la derecha para el usuario (fondo `--accent-fill`, texto blanco) y a la izquierda para la IA, con etiqueta de rol en mayúsculas.
- **Razonamiento del modelo** en un `<details>` plegable (no ensucia la conversación) y texto `pre-wrap` para conservar saltos de línea.
- **Formulario** inferior con input flex + botón `.btn--primary` «Enviar» / `.btn--danger` «Detener», con foco usando `box-shadow: 0 0 0 3px var(--accent-soft)` (mismo estilo que los inputs del formulario de productos).
- **Errores** en una franja `--danger-soft` con `role="alert"`, coherente con los avisos `.notice` de la app.
- **Responsive:** todos los bloques usan `flex-wrap`, así se adapta a pantallas chicas sin reglas de media query nuevas.
- **Cambio de fondo (claro y oscuro):** el botón de la cabecera recorre **10 tonos que alternan entre oscuro y claro**, así que con un solo clic la página pasa de un fondo oscuro a uno claro (y al revés). Tonos **oscuros**: `#131110` grafito, `#17171a` carbón, `#101410` verde, `#16110d` marrón y `#0e1118` azul. Tonos **claros**: `#faf6ef` ferretería, `#f5f5f5` gris, `#f5f0e6` madera, `#e8f5e9` verde y `#fff3e0` ámbar. Como todo el proyecto (incluida la tarjeta del chat) se pinta con `var(--bg)`, el nuevo tono se aplica a toda la página **sin recargar** y sin romper la paleta de acentos ni los estados del chat.
- **Cómo se cambia el tema completo:** cada opción es un par `{ bg, tema }`. El tono se fija con `document.documentElement.style.setProperty('--bg', …)` y el tema con `document.documentElement.setAttribute('data-tema', 'claro' | 'oscuro')`. La regla **`html[data-tema='claro']`** reescribe toda la paleta (textos, tarjetas, bordes, acentos, estados y `color-scheme`) con **especificidad `0,1,1`**, que gana a la de `:root` (`0,1,0`), por lo que no hace falta ningún `!important`. El propio botón muestra a dónde va —«Cambiar a fondo claro» / «Cambiar a fondo oscuro»— con un `computed`, y el `meta theme-color` de `index.html` sigue el tono elegido para la barra del navegador móvil.
- Accesibilidad: `aria-labelledby` en la sección, `aria-live="polite"` en los mensajes y clases `sr-only` para las etiquetas ocultas.

---

## 6. Dificultades encontradas y cómo se resolvieron

1. **Ollama devolvía `403 Forbidden` (CORS).** Al abrir la app por la IP de la máquina (`http://10.x.x.x:5173`), el header `Origin` llegaba con esa IP y Ollama lo rechazaba. **Solución:** no llamar a `11434` desde el navegador, sino usar el **proxy de Vite** (`/ollama`) forzando `origin: http://localhost` en las cabeceras reenviadas. Así funciona igual por `localhost` que por IP, sin configurar CORS en Ollama.
2. **Respuestas que «se cortaban» o no llegaban completas.** El streaming de Ollama es NDJSON y el `fetch` entrega los datos en *chunks* arbitrarios: una línea JSON puede partirse entre dos lecturas. **Solución:** acumular todo en un `buffer`, dividir por `\n`, dejar la última línea incompleta para la siguiente vuelta e ignorar los `JSON.parse` que fallan.
3. **El modelo tardaba en mostrar el texto** (modelos con «razonamiento» largo tipo qwen3). **Solución:** preferir en la preselección modelos de respuesta directa (`qwen2.5|llama|mistral|phi`), limitar la respuesta con `options.num_predict: 600` y mostrar el razonamiento en un `<details>` mientras el texto llega.
4. **Ollama apagado o sin modelos:** la app no debe romperse. **Solución:** estado triestado `ollamaOk` (`null/true/false`) con etiqueta de conexión en vivo, mensaje de error con el comando exacto a ejecutar (`ollama serve` / `ollama pull llama3.2`) y botón «Reconectar» que reintenta `loadModels()`.
5. **Confusión de puertos entre la base y esta actividad:** el README/base hablaba del 8080 (NGINX) y el dev server quedó en **5173**. **Solución:** unificar documentación: desarrollo en 5173 (con proxy a Ollama) y 8080 reservado para NGINX en producción, dejando asentado que en NGINX hay que replicar el `location /ollama`.
6. **El chat debía conocer el inventario sin exponer datos por fuera.** **Solución:** construir el `system prompt` en el cliente con `inventoryContext()` (productos + sugerencias de compra), de modo que todo se procesa en local: **sin servicios externos ni envío de datos a internet**.
7. **El chat no funcionaba detrás de NGINX (500/504).** Tres causas: (a) `nginx.conf` no tenía el proxy a Ollama → se agregó `location /ollama/`; (b) el worker de nginx (`www-data`) no podía leer la carpeta del proyecto (`/home/...` con permisos `700`) → 500 en los estáticos, resuelto con permisos de tránsito (`chmod o+x`) o ajustando `root`; (c) la **primera** respuesta tarda porque Ollama carga el modelo en RAM y NGINX cortaba con **504** → `proxy_read_timeout 600s`.
8. **`qwen3.5:4b` moría con `llama-server ... signal: killed`.** Era el **OOM killer**: el modelo (3,3 GB) no cabía en la RAM de la máquina de prueba (3,8 GB). **Solución:** documentar el requisito de RAM por modelo y ofrecer variantes livianas (`qwen3.5:0.8b`); el selector permite cambiar de modelo sin tocar código.
9. **El modelo no decía su nombre y `qwen3.5` tardaba muchísimo en un «hola».** Dos causas: (a) los modelos chicos ignoran instrucciones complejas → se agregó al *system prompt* un **ejemplo** con la respuesta exacta que debe dar; (b) los modelos `qwen3.5` traen el **modo razonamiento activado**, que escribe un texto largo «en vivo» antes de responder → se envía **`think: false`**, y de paso `num_ctx: 2048` para aliviar la RAM. Además, al cambiar de modelo se limpia el chat para que no repita la identidad del anterior. Resultado probado: *«¿Qué modelo eres?»* → `Soy qwen2.5-coder:1.5b, una IA local de esta ferretería.` y con `qwen3.5:0.8b` → `qwen3.5:0.8b`, sin bloque de razonamiento.

---

## Estructura del proyecto

- `src/composables/useProducts.js` — CRUD de productos, persistencia en `localStorage` e IA local (`getPurchaseSuggestions`).
- `src/components/ProductForm.vue` — Formulario de alta/edición con categorías de ferretería.
- `src/components/ProductList.vue` — Tabla de inventario con badges de stock.
- `src/components/PurchaseSuggestions.vue` — Sugerencias de compra de la IA local.
- `src/components/OllamaChat.vue` — **Chat con Ollama (Actividad 5).**
- `src/style.css` — variables de diseño (paleta en modo oscuro), `@font-face` de las tipografías y todos los estilos.
- `src/assets/fonts/` — fuentes auto-hospedadas `manrope-latin.woff2` y `space-grotesk-latin.woff2` (subset *latin*, con acentos y «ñ»).
- `src/App.vue` — Layout, estadísticas, búsqueda, avisos y montaje del chat.
- `vite.config.js` — Puerto 5173, `host: '0.0.0.0'` y proxy `/ollama` → `127.0.0.1:11434` (desarrollo).
- `nginx.conf` — Puerto 8080: sirve `dist/` **y** hace de proxy `/ollama` → `127.0.0.1:11434` (producción, local y externo).
