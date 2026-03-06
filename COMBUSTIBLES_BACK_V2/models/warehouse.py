from db import db
from datetime import datetime

class WarehouseModel(db.Document):
    meta = {'collection': 'warehouses'}

    nombre = db.StringField(required=True, unique=True, default="Tanque Principal")
    tipo_combustible = db.StringField(required=True, choices=["GASOLINA", "PETROLEO"])
    
    capacidad_maxima = db.FloatField(required=False, default=999999) # Virtualmente infinito
    stock_actual = db.FloatField(required=True, default=0)
    
    updated_at = db.DateTimeField(default=datetime.utcnow)

class WarehouseTransactionModel(db.Document):
    """Historial de ingresos (compra) o egresos (abastecimiento vehículos) del almacén"""
    meta = {'collection': 'warehouse_transactions'}
    
    warehouse = db.ReferenceField(WarehouseModel, required=True)
    tipo_movimiento = db.StringField(required=True, choices=["INGRESO", "SALIDA", "AJUSTE", "DEVOLUCION"])
    cantidad_galones = db.FloatField(required=True)
    stock_antes = db.FloatField(required=True)
    stock_despues = db.FloatField(required=True)
    
    # Referencias opcionales para trazabilidad
    referencia = db.StringField() # Ej "Compra Factura #123" o "Abastecimiento Placa ABC"
    
    fecha = db.DateTimeField(default=datetime.utcnow)
