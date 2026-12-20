/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' in dev-like builds that include window.__hall (set by scripts, never a secrets file). */
  readonly VITE_HALL_DEBUG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
