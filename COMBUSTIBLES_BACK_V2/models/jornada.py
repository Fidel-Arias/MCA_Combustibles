from db import db
from datetime import datetime
from .vehicle import VehicleModel
from .user import UserModel

class JornadaModel(db.Document):
    meta = {'collection': 'jornadas'}

    # Actores
    admin = db.ReferenceField(UserModel, required=True) # El que inicia/abastece
    operador = db.ReferenceField(UserModel, required=True) # El que conduce
    vehiculo = db.ReferenceField(VehicleModel, required=True)
    
    # Tiempos y Estado
    fecha_inicio = db.DateTimeField(default=datetime.utcnow)
    fecha_fin = db.DateTimeField()
    estado = db.StringField(required=True, choices=["ABIERTA", "CERRADA"], default="ABIERTA")
    
    # Lecturas (Kilometraje/Horas)
    lectura_inicial = db.FloatField(required=True)
    lectura_final = db.FloatField()
    recorrido_o_horas = db.FloatField(default=0)
    
    # Combustible (Control de Stock)
    # Combustible (Control de Stock)
    combustible_abastecido = db.FloatField(default=0)
    stock_inicial = db.FloatField(default=0) # Snapshot antes del viaje (antes de reabastecer)
    stock_final = db.FloatField(default=0)   # Snapshot despues del cierre (despues de consumo)
    
    # Información Adicional
    observaciones_inicio = db.StringField()
    observaciones_fin = db.StringField()
    evidencia_url = db.StringField()
    
    def cerrar_jornada(self, lectura_final, observaciones=None, evidencia_url=None):
        if lectura_final < self.lectura_inicial:
            # Permitir igualdad (0 recorrido) pero no negativo
            raise ValueError(f"La lectura final ({lectura_final}) no puede ser menor a la inicial ({self.lectura_inicial})")
            
        self.lectura_final = lectura_final
        self.recorrido_o_horas = lectura_final - self.lectura_inicial
        self.fecha_fin = datetime.utcnow()
        self.estado = "CERRADA"
        if observaciones:
            self.observaciones_fin = observaciones
        if evidencia_url:
            self.evidencia_url = evidencia_url
