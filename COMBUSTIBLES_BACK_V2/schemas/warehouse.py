from marshmallow import Schema, fields, validate

class WarehouseSchema(Schema):
    id = fields.Str(dump_only=True)
    nombre = fields.Str(required=True)
    tipo_combustible = fields.Str(required=True, validate=validate.OneOf(["GASOLINA", "PETROLEO"]))
    capacidad_maxima = fields.Float(required=True, validate=validate.Range(min=0))
    stock_actual = fields.Float(dump_only=True)

class WarehouseRefillSchema(Schema):
    cantidad = fields.Float(required=True, validate=validate.Range(min=0.1))
    referencia = fields.Str(required=True, metadata={"description": "Nro Factura o Guía de Remisión"})

class TransactionSchema(Schema):
    id = fields.Str(dump_only=True)
    warehouse = fields.Nested(WarehouseSchema, dump_only=True)
    tipo_movimiento = fields.Str(dump_only=True)
    cantidad_galones = fields.Float(dump_only=True)
    stock_antes = fields.Float(dump_only=True)
    stock_despues = fields.Float(dump_only=True)
    referencia = fields.Str(dump_only=True)
    fecha = fields.DateTime(dump_only=True)

class PaginatedTransactionSchema(Schema):
    items = fields.List(fields.Nested(TransactionSchema), dump_only=True)
    total = fields.Int(dump_only=True)
    page = fields.Int(dump_only=True)
    per_page = fields.Int(dump_only=True)
    total_pages = fields.Int(dump_only=True)
