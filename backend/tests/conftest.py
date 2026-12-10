"""Configuración común de las pruebas.

Se define JWT_SECRET ANTES de importar la app, así las pruebas no dependen de un .env.
"""
import os

os.environ.setdefault("JWT_SECRET", "clave-solo-para-pruebas-0123456789-abcdefghij")
os.environ.setdefault("JWT_MINUTOS", "60")
os.environ.setdefault("APP_ENTORNO", "desarrollo")
