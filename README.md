# Inventario de Ferretería

Aplicación web de inventario para productos de ferretería (herramientas, pinturas, fijaciones, fontanería, electricidad, etc.), creada a partir del proyecto **inventario-computacion** y adaptada al dominio de ferretería.

Incluye **IA local** de sugerencias de compra (100 % en el navegador, sin red ni modelos externos): cuando un producto tiene stock bajo (≤ 3), sugiere comprar hasta completar 10 unidades; si el stock es 0, la prioridad es crítica.

Los datos se guardan en `localStorage`, por lo que la app funciona por completo sin servidor de base de datos.

## Puerto 8080 (local y externo)

El proyecto está configurado para escuchar en el puerto **8080** y en todas las interfaces (`0.0.0.0`), tanto en modo desarrollo como en preview. Esto permite acceder desde la misma PC (`http://localhost:8080`) o desde otros dispositivos de la red (`http://<IP-de-la-PC>:8080`).

## Desarrollo

```bash
npm install
npm run dev
```

Abre http://localhost:8080

## Build y preview

```bash
npm run build
npm run preview
```

Esto levanta el build en el puerto 8080, accesible local y externamente.

## NGINX (puerto 8080)

Para servir la app con NGINX en producción:

1. Buildea el proyecto: `npm run build`
2. Copia `nginx.conf` a `/etc/nginx/conf.d/inventario-ferreteria.conf`
3. Ajusta la ruta `root` a la carpeta `dist` de este proyecto
4. Valida y recarga: `sudo nginx -t && sudo systemctl reload nginx`
5. Abre el puerto 8080 en el firewall si aplica (ej. `sudo ufw allow 8080/tcp`)

Acceso: http://localhost:8080 o http://<IP-de-la-PC>:8080

## Estructura

- `src/composables/useProducts.js` — CRUD de productos, persistencia en localStorage e **IA local** (`getPurchaseSuggestions`).
- `src/components/ProductForm.vue` — Formulario de alta/edición con categorías de ferretería.
- `src/components/ProductList.vue` — Tabla de inventario con badges de stock.
- `src/components/PurchaseSuggestions.vue` — Muestra las sugerencias de la IA local.
- `src/App.vue` — Layout, estadísticas, búsqueda y avisos.
- `vite.config.js` — Puerto 8080 y `host: '0.0.0.0'` para acceso local y externo.
- `nginx.conf` — Configuración de NGINX para servir el build en el puerto 8080.
