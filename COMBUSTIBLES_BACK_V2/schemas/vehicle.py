from marshmallow import Schema, fields, validate

class VehicleSchema(Schema):
    id = fields.Str(dump_only=True)
    placa = fields.Str(required=True, validate=validate.Length(min=3))
    nombre = fields.Str(required=True)
    
    tipo_transito = fields.Str(required=True, validate=validate.OneOf(["LINEA_AMARILLA", "LINEA_BLANCA"]))
    tipo_combustible = fields.Str(required=True, validate=validate.OneOf(["GASOLINA", "PETROLEO"]))
    tipo_medicion = fields.Str(required=True, validate=validate.OneOf(["HOROMETRO", "ODOMETRO", "NINGUNO"]))
    
    capacidad_tanque = fields.Float(load_default=0, validate=validate.Range(min=0))
    factor_consumo = fields.Float(load_default=0, validate=validate.Range(min=0))
    
    lectura_inicial = fields.Float(required=True, validate=validate.Range(min=0))
    lectura_final = fields.Float(load_default=0, validate=validate.Range(min=0), load_only=True, attribute="lectura_actual")
    # Nota: 'lectura_final' en el JSON de entrada se mapea a 'lectura_actual' en la BD
    
    combustible_inicial = fields.Float(load_default=0, validate=validate.Range(min=0), load_only=True, attribute="combustible_actual")
    # Nota: 'combustible_inicial' se mapea a 'combustible_actual'
    
    lectura_actual = fields.Float(dump_only=True)
    combustible_actual = fields.Float(dump_only=True)
    
    last_refuel_info = fields.Dict(dump_only=True)

    created_at = fields.DateTime(dump_only=True)
