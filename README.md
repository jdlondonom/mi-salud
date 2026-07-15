# Mi Salud

Organizador personal de salud para pacientes con varios especialistas a la
vez: citas, fórmulas médicas, entregas de medicamentos, órdenes y resultados
de exámenes, tendencias de laboratorio e historial por profesional.

**Local-first y security-first**: no hay servidor, cuentas ni telemetría. Los
datos viven únicamente en tu dispositivo, cifrados en reposo.

> Herramienta de organización personal. No reemplaza las indicaciones de tu médico.

## Cómo correrla

```bash
npm install
npm run dev      # desarrollo en http://localhost:5173
npm test         # pruebas (cifrado, persistencia, respaldo)
npm run build    # producción (CSP estricta + PWA offline)
npm run preview  # servir el build de producción
```

En el primer arranque la app pide crear un PIN (mínimo 6 dígitos) o una frase
de acceso (recomendada). Después ofrece cargar **datos de ejemplo** que
recrean un caso realista: cita de control con el internista, fórmulas de
distintas vigencias, tres perfiles lipídicos con su tendencia y tres pruebas
de esfuerzo con PDF.

## Cómo instalarla en el celular

La app es una PWA: tras la primera carga funciona 100 % sin conexión.

- **Safari (iPhone/iPad)**: botón Compartir → "Agregar a pantalla de inicio".
- **Chrome / Edge (Android)**: menú ⋮ → "Instalar aplicación".
- **Samsung Internet**: menú ≡ → "Agregar página a" → "Pantalla de inicio".
- **Firefox (Android)**: menú ⋮ → "Instalar".

Instalarla importa: los navegadores conceden **almacenamiento persistente**
con más facilidad a las apps instaladas (en Safari iOS es prácticamente
indispensable para que los datos no corran riesgo de desalojo). El estado del
almacenamiento se ve en **Ajustes**.

## Cómo respaldar

En **Ajustes → Respaldo**:

- **Exportar respaldo cifrado**: genera un archivo `.json` cifrado con una
  contraseña que defines en el momento (independiente de tu PIN). Guárdalo en
  otro dispositivo o en tu nube personal.
- **Importar respaldo**: restaura un archivo de respaldo. Reemplaza todos los
  datos actuales; si la contraseña es incorrecta, no se toca nada.
- **Exportar sin cifrar**: disponible solo tras una advertencia explícita; el
  archivo queda legible por cualquiera.

La app te recuerda exportar un respaldo si pasan más de 30 días del último.
Hazlo un hábito: **es tu única red de seguridad**.

## Modelo de seguridad

Qué protege:

- **Cifrado en reposo real**: cada registro y cada adjunto se cifra con
  AES-256-GCM. Inspeccionar IndexedDB con DevTools solo muestra blobs
  cifrados. La clave maestra se genera aleatoriamente una sola vez y se
  guarda envuelta (cifrada) con una clave derivada de tu PIN/frase mediante
  PBKDF2-SHA256 con 600.000 iteraciones y salt aleatorio.
- **El PIN nunca se almacena** (ni siquiera hasheado): se verifica intentando
  desenvolver la clave maestra; el tag de autenticación de AES-GCM hace de
  verificador. Cambiar el PIN solo re-envuelve la clave maestra — no recifra
  los datos — y el PIN anterior queda revocado.
- **Auto-bloqueo**: por inactividad (configurable) y al pasar la app a
  segundo plano. Al bloquear se eliminan las claves de memoria y la pantalla
  de bloqueo no muestra ningún dato.
- **Anti fuerza bruta local**: retardos incrementales (1 s → 5 s → 30 s →
  5 min) tras intentos fallidos. Es fricción para quien tome tu teléfono
  prestado; la protección criptográfica real es el costo de PBKDF2
  multiplicado por la entropía de tu secreto — por eso una frase es mejor
  que un PIN corto.

Qué NO protege (honestidad ante todo):

- **Un dispositivo comprometido con malware**: si algo puede leer la pantalla
  o la memoria mientras usas la app, puede leer lo que tú leas. Ninguna app
  web puede protegerte de eso.
- **Pérdida del PIN sin respaldo**: no hay servidor, así que no existe
  "olvidé mi contraseña". Sin PIN y sin respaldo, los datos son
  irrecuperables — por diseño.
- **Coerción o un atacante que conozca tu PIN.**

### Nota de arquitectura

Si en el futuro se agrega sincronización multi-dispositivo, se hará con
backend, autenticación robusta (passkeys) y cifrado de extremo a extremo.
No se improvisará sincronización sobre esta base local.

## Stack

React 19 + TypeScript + Vite · Dexie (IndexedDB) con capa de cifrado propia
sobre Web Crypto · Recharts (carga diferida) · Tailwind CSS · vite-plugin-pwa
(Workbox) · Vitest. Sin CDNs: todos los assets se sirven empaquetados.
