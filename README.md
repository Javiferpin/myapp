# MyApp

Mi app personal (PWA) para móvil y ordenador.

- **Módulo Entrenador**: rutinas, registro de series, temporizador de descanso, historial, progreso con gráficas, récords y entrenador automático.
- Datos guardados en Supabase (protegidos con login + RLS) y en local para funcionar sin conexión.
- Publicación: `scripts/deploy.sh` compila y sube la app a la rama `gh-pages` (GitHub Pages).

Desarrollo: `npm install` · `npm run dev` · `npm run build`
