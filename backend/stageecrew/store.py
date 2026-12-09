import os
from functools import lru_cache

import firebase_admin
from firebase_admin import firestore


@lru_cache
def db():
    try:
        app = firebase_admin.get_app()
    except ValueError:
        app = firebase_admin.initialize_app(
            options={"projectId": os.getenv("GOOGLE_CLOUD_PROJECT", "stageecrew")}
        )
    return firestore.client(app)


def event_ref(event_id):
    return db().collection("events").document(event_id)


def job_ref(job_id):
    return db().collection("jobs").document(job_id)
