"""Configuración leída de variables de entorno o del archivo .env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_nombre: str = "PizzaSmart API"
    app_entorno: str = "desarrollo"
    cors_origenes: str = "http://localhost:5173"
    database_url: str = ""

    # --- Autenticación (Sprint 2, T2-13) ---
    # Clave con la que se firman los JWT. Obligatoria, mínimo 32 caracteres. NUNCA se sube al repo.
    jwt_secret: str = ""
    jwt_algoritmo: str = "HS256"
    jwt_minutos: int = 60

    # --- IA generativa del chat (T4-14). Opcional: sin clave el chat sigue con sus reglas. ---
    # Cualquier servicio compatible con «chat completions» de OpenAI. Por defecto, Google Gemini
    # (tiene plan gratuito). La clave NUNCA se sube al repo ni se envía al navegador.
    ia_api_key: str = ""
    ia_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    ia_modelo: str = "gemini-3.5-flash-lite"
    ia_timeout_s: float = 8.0
    ia_max_tokens: int = 220

    @property
    def ia_configurada(self) -> bool:
        return bool(self.ia_api_key.strip())

    @property
    def lista_cors(self) -> list[str]:
        return [o.strip() for o in self.cors_origenes.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
