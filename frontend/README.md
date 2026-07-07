# YachayPlay Frontend

PWA estatica para la experiencia docente y alumno de YachayPlay.

## Ejecutar

Desde la raiz del proyecto:

```bash
npm run frontend
```

Luego abre:

```text
http://127.0.0.1:5173
```

## Conectar con el backend

La app usa por defecto:

```text
http://localhost:3000/api
```

Puedes cambiarlo desde `Ajustes > URL de API`.

## Incluye

- Tablero docente con metricas, alertas y alumnos.
- Modo demo para presentar sin backend activo.
- Modo alumno con ejercicios bilingues y dificultad adaptativa.
- Cola offline de sesiones en `localStorage`.
- Sincronizacion con `/api/sync/offline`.
- Generador de ejercicios conectado a `/api/ia/ejercicio`.
- Manifest y service worker para instalacion PWA.
