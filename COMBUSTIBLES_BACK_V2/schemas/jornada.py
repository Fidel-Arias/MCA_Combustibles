from marshmallow import Schema, fields, validate

from .user import UserSchema
from .vehicle import VehicleSchema

class JornadaInicioSchema(Schema):
    admin_id = fields.Str(required=True, metadata={"description": "ID del Admin que autoriza la salida"})
    vehiculo_id = fields.Str(required=True)
    operador_id = fields.Str(required=True)
    combustible_abastecido = fields.Float(load_default=0, validate=validate.Range(min=0))
    observaciones = fields.Str()
    fecha_inicio = fields.DateTime(load_default=None) # Opcional, si no se envía usa UTC Now en Back

class JornadaCierreSchema(Schema):
    lectura_final = fields.Float(required=True, validate=validate.Range(min=0))
    observaciones = fields.Str()
    evidencia_url = fields.Str(allow_none=True)

class JornadaUpdateSchema(Schema):
    operador_id = fields.Str()
    combustible_abastecido = fields.Float(validate=validate.Range(min=0))
    observaciones = fields.Str()
    lectura_final = fields.Float(validate=validate.Range(min=0))

class JornadaResponseSchema(Schema):
    id = fields.Str(dump_only=True)
    estado = fields.Str(dump_only=True)
    
    admin = fields.Nested(UserSchema, dump_only=True)
    vehiculo = fields.Nested(VehicleSchema, dump_only=True)
    operador = fields.Nested(UserSchema, dump_only=True)
    
    fecha_inicio = fields.DateTime(dump_only=True)
    fecha_fin = fields.DateTime(dump_only=True)
    
    lectura_inicial = fields.Float(dump_only=True)
    lectura_final = fields.Float(dump_only=True)
    recorrido_o_horas = fields.Float(dump_only=True)
    
    combustible_abastecido = fields.Float(dump_only=True)
    stock_inicial = fields.Float(dump_only=True)
    stock_final = fields.Float(dump_only=True)
    
    observaciones_inicio = fields.Str(dump_only=True)
    observaciones_fin = fields.Str(dump_only=True)
    evidencia_url = fields.Str(dump_only=True)

class PaginatedJornadaResponseSchema(Schema):
    items = fields.List(fields.Nested(JornadaResponseSchema), dump_only=True)
    total = fields.Int(dump_only=True)
    page = fields.Int(dump_only=True)
    per_page = fields.Int(dump_only=True)
    total_pages = fields.Int(dump_only=True)
