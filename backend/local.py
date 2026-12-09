"""Run with uvicorn local:app --app-dir backend."""

import os

from asgiref.wsgi import WsgiToAsgi
from stageecrew.api import app as http_app

os.environ.setdefault("LOCAL_WORKER", "1")
app = WsgiToAsgi(http_app)
