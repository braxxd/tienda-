/**
 * Punto de entrada documentado para refresh (misma implementación que `solicitarRefreshTokens` en `api-client`).
 * Evita duplicar lógica y dependencias circulares (`api-client` no puede importar desde `auth/`).
 */
export { solicitarRefreshTokens } from '../lib/api-client'
