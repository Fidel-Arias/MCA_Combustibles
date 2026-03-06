import flask
import json

# Compatibility patch for flask-mongoengine with Flask 3.x
if not hasattr(flask.json, "JSONEncoder"):
    class JSONEncoder(json.JSONEncoder):
        pass
    flask.json.JSONEncoder = JSONEncoder

from flask_mongoengine import MongoEngine

db = MongoEngine()
