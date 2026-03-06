from flask import Flask
from flask_smorest import Api
from flask_cors import CORS
from flask_jwt_extended import JWTManager
import os
from dotenv import load_dotenv

from db import db
from resources.vehicle import blp as VehicleBlueprint
from resources.user import blp as UserBlueprint
from resources.jornada import blp as JornadaBlueprint
from resources.warehouse import blp as WarehouseBlueprint
from resources.abastecimiento import blp as AbastecimientoBlueprint
from resources.reporte import blp as ReporteBlueprint
from resources.upload import blp as UploadBlueprint

load_dotenv()

import flask.json
app = Flask(__name__)
app.json_encoder = flask.json.JSONEncoder
CORS(app)

# Configuración MongoDB
app.config["MONGODB_SETTINGS"] = {
    'host': os.getenv("MONGODB_URI", "mongodb+srv://grupoupgradeperu:CUhQCqGo3DG7z4sN@upgradedb.vcn6i.mongodb.net/MCA_Inventario_DEV")
}

# Configuración JWT
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key-change-this@!")

# Swagger Configuration
app.config["API_TITLE"] = "MCA Backend API"
app.config["API_VERSION"] = "v1"
app.config["OPENAPI_VERSION"] = "3.0.3"
app.config["OPENAPI_URL_PREFIX"] = "/"
app.config["OPENAPI_SWAGGER_UI_PATH"] = "/swagger-ui"
app.config["OPENAPI_SWAGGER_UI_URL"] = "https://cdn.jsdelivr.net/npm/swagger-ui-dist/"

db.init_app(app)
jwt = JWTManager(app)
api = Api(app)

api.register_blueprint(VehicleBlueprint, url_prefix='/api')
api.register_blueprint(UserBlueprint, url_prefix='/api')
api.register_blueprint(JornadaBlueprint, url_prefix='/api')
api.register_blueprint(WarehouseBlueprint, url_prefix='/api')
api.register_blueprint(AbastecimientoBlueprint, url_prefix='/api')
api.register_blueprint(ReporteBlueprint, url_prefix='/api')
api.register_blueprint(UploadBlueprint, url_prefix='/api')

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)