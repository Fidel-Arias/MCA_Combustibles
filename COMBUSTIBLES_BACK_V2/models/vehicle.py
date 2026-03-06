from db import db
from datetime import datetime
from .user import UserModel  # Importar para referencia

class VehicleModel(db.Document):
    meta = {'collection': 'vehicles'}

    placa = db.StringField(required=True, unique=True, min_length=3, max_length=20)
    nombre = db.StringField(required=True, max_length=100)
    
    tipo_transito = db.StringField(required=True, choices=["LINEA_AMARILLA", "LINEA_BLANCA"])
    tipo_combustible = db.StringField(required=True, choices=["GASOLINA", "PETROLEO"])
    tipo_medicion = db.StringField(required=True, choices=["HOROMETRO", "ODOMETRO", "NINGUNO"])
    
    capacidad_tanque = db.FloatField(required=True, min_value=0)
    factor_consumo = db.FloatField(required=True, min_value=0)
    
    lectura_inicial = db.FloatField(required=True, min_value=0)
    lectura_actual = db.FloatField(required=True, min_value=0)
    combustible_actual = db.FloatField(required=True, min_value=0)
    
    # Nuevo: Operador asignado
    operador_asignado = db.ReferenceField(UserModel, required=False)
    
    created_at = db.DateTimeField(default=datetime.utcnow)
    updated_at = db.DateTimeField(default=datetime.utcnow)

    def save(self, *args, **kwargs):
        if not self.created_at:
            self.created_at = datetime.utcnow()
        self.updated_at = datetime.utcnow()
        return super(VehicleModel, self).save(*args, **kwargs)
