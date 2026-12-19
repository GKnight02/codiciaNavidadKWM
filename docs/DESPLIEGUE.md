# Despliegue en Cloudflare

Guía para publicar «Las 10 codicias bajo el árbol» y para actualizarlo con cambios pequeños.
Rama de producción: `prod`. Rama de trabajo: `dev`.

Todos los comandos se corren en la raíz del proyecto.

---

## Parte 1: primer despliegue (una sola vez)

### 1. Entrar a Cloudflare
```
npx wrangler login
```

### 2. Crear la base de datos remota
```
npx wrangler d1 create codicia-kinm-db
```
Copia el `database_id` que imprime y pégalo en `wrangler.jsonc`, en lugar de `00000000-0000-0000-0000-000000000000`.

### 3. Revisar las variables de `wrangler.jsonc`
- `FECHA_INICIO`: `2026-12-16` (regalo 1; el 10 cae el 25). Formato `AAAA-MM-DD`, 00:00 hora de Lima.
- `WHATSAPP`: tu número con código de país, sin "+".

### 4. Aplicar las migraciones a la D1 remota
```
npm run db:remoto
```

### 5. Cargar los secretos
`.dev.vars` no se sube a Cloudflare. Cada secreto se carga a mano (cada comando pide el valor):
```
npx wrangler secret put FRASE_ENTRADA   # Amistad no lineal
npx wrangler secret put CLAVE_ADMIN
npx wrangler secret put FIRMA_COOKIE
```
- **No** cargues `FECHA_SIMULADA`: en producción debe usarse la fecha real.
- Usa una `CLAVE_ADMIN` y una `FIRMA_COOKIE` distintas y largas, no las de local.
- Si `secret put` dice que el Worker no existe, haz primero el paso 6 y repite los secretos.

### 6. Primer deploy
```
npm test
npm run deploy
```
Te da la URL `https://codicianavidad.gknightav.workers.dev`.

### 7. La URL final: `codicianavidad.gknightav.workers.dev`
La URL gratuita sale del `name` de `wrangler.jsonc` más el subdominio de tu cuenta (`gknightav`). Por eso el Worker se llama `codicianavidad`:
```jsonc
"name": "codicianavidad",
```
No hace falta `routes` ni dominio propio. Si algún día compras un dominio y lo agregas a Cloudflare, se puede añadir `"routes": [{ "pattern": "codicianavidad.tudominio.dev", "custom_domain": true }]`.

`calendario.gknightav.workers.dev` es otro Worker y no se toca.

### 8. Probar
- Abre `https://codicianavidad.gknightav.workers.dev` e ingresa con la frase de entrada.
- Abre `/admin` con la clave de admin.
- Comprueba que antes del 16 todos los regalos salen cerrados y que en `/admin` puedes probar cada juego sin gastar intentos.

---

## Parte 2: despliegue automático con `git push` a `prod`

### 1. Subir la rama
```
git push origin prod
```

### 2. Conectar el repo en Cloudflare
1. Panel de Cloudflare → **Workers & Pages** → Worker `codicianavidad`.
2. **Settings → Builds → Connect**.
3. Elige GitHub, autoriza y selecciona el repo de este proyecto.

### 3. Configurar el build
| Campo | Valor |
|---|---|
| Production branch | `prod` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

- Desactiva los builds de otras ramas (o deja `dev` sin deploy) para que solo `prod` publique.
- El nombre del Worker en Cloudflare debe ser igual al `name` de `wrangler.jsonc` (`codicianavidad`). Si no coincide, el build falla.

---

## Parte 3: flujo diario para cambios pequeños

```
git checkout dev
# ...haces los cambios y pruebas en local...
npm run build
npm test
git add .
git commit -m "describe el cambio"
git push origin dev

git checkout prod
git merge dev
git push origin prod      # Cloudflare construye y despliega solo
git checkout dev
```

### Casos que el push NO cubre

**Cambios de contenido o de base de datos**
El push no aplica migraciones. Antes de hacer push a `prod`:
1. Edita `docs/CONTENIDO.md`.
2. `npm run contenido` (genera una migración nueva).
3. Haz commit de la migración.
4. `npm run db:remoto`.
5. Ahora sí, push a `prod`.

Nunca edites una migración ya aplicada en remoto: no se vuelve a ejecutar. Crea una nueva.

**Cambiar un secreto**
```
npx wrangler secret put NOMBRE
```
No requiere deploy.

**Cambiar `FECHA_INICIO` o `WHATSAPP`**
Se editan en `wrangler.jsonc` y se publican con un push a `prod`.

---

## Resumen rápido

| Quiero... | Hago... |
|---|---|
| Publicar por primera vez | Parte 1 |
| Que cada push a `prod` publique | Parte 2 |
| Cambiar código o textos | `dev` → merge a `prod` → push |
| Cambiar contenido de los días | `npm run contenido` + `npm run db:remoto` + push |
| Cambiar una clave | `npx wrangler secret put NOMBRE` |
| Publicar a mano sin push | `npm run deploy` |
| Cambiar la URL de la web | Cambiar `name` en `wrangler.jsonc` (Parte 1, paso 7) |

