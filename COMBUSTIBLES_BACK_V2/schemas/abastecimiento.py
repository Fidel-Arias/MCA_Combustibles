from marshmallow import Schema, fields, validate

class AbastecimientoInputSchema(Schema):
    vehiculo_id = fields.Str(required=True)
    abastecedor_id = fields.Str(required=True, metadata={"description": "ID del Admin que autoriza"})
    cantidad_galones = fields.Float(required=True, validate=validate.Range(min=0.1))
    observaciones = fields.Str()

class AbastecimientoResponseSchema(Schema):
    id = fields.Str(dump_only=True)
    vehiculo_placa = fields.Str(attribute="vehiculo.placa", dump_only=True)
    fecha_hora = fields.DateTime(dump_only=True)
    cantidad_galones = fields.Float(dump_only=True)
    almacen_origen = fields.Str(attribute="almacen_origen.nombre", dump_only=True)
