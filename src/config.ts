// src/config.ts

export const WEB_APP_ORIGIN = "https://dazzling-madeleine-81d74c.netlify.app";

// URL에 반드시 ?from=extension 파라미터 포함
export const LOGIN_URL = `${WEB_APP_ORIGIN}/?from=extension`;
export const SETUP_URL = `${WEB_APP_ORIGIN}/main?from=extension`;
