/// <reference types="vite/client" />

/** Variables VITE_* expuestas en el cliente (fusiona con las de `vite/client`). */
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
}
