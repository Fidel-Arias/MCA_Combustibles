from datetime import datetime
from db import db
from models.vehicle import VehicleModel
from models.warehouse import WarehouseModel

class AbastecimientoModel(db.Document):
    meta = {'collection': 'abastecimientos'}

    vehiculo = db.ReferenceField(VehicleModel, required=True)
    # Admin o personal que realiza el abastecimiento (podría ser usuario o texto libre si es externo)
    abastecedor_id = db.StringField(required=True) 
    
    fecha_hora = db.DateTimeField(default=datetime.utcnow)
    cantidad_galones = db.FloatField(required=True)
    
    # Snapshot del horómetro/odómetro al momento de cargar (opcional pero útil para cálculo preciso)
    lectura_momento = db.FloatField(required=False)
    
    # Origen del combustible
    almacen_origen = db.ReferenceField(WarehouseModel, required=True)
    
    observaciones = db.StringField()
