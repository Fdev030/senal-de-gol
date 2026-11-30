# Función `tabla-publica`

Arma la tabla de posiciones de un grupo para la página pública `senaldegol.netlify.app/?tabla=<token>` (sin sesión).
El token está en `grupos_publicos` (`sql/32-tabla-publica.sql`); lo activan, cambian y desactivan el admin del grupo y
el VIP desde la ventana de miembros. Muestra apodos (`usuarios.nombre`), no nombres reales.

Usa las mismas reglas que la app (`calcPts` y `randomsSinPuntos`, copiadas de `public/js/utilidades.js`, con las
renovaciones de randoms del grupo). **Si cambian esas reglas en la página, hay que cambiarlas también acá.**

## Despliegue (primero en pruebas, después en producción)

1. SQL Editor: `sql/32-tabla-publica.sql`.
2. Edge Functions → Deploy a new function → Via Editor: `tabla-publica` con `index.ts`, **Verify JWT apagado**
   (la página pública no tiene sesión; la función solo responde a un token válido).
3. No necesita secretos propios (`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` son del sistema).
