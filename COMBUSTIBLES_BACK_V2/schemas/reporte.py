from marshmallow import Schema, fields

class ReporteConsumoSchema(Schema):
    placa = fields.Str()
    tipo_combustible = fields.Str()
    total_recorrido = fields.Float()
    total_combustible_abastecido = fields.Float()
    rendimiento_real = fields.Float(metadata={"description": "Km o Horas por Galón"})
    rendimiento_teorico = fields.Float(metadata={"description": "Factor de Consumo esperado (invertido si aplica)"})
    desviacion = fields.Float(metadata={"description": "% de diferencia"})

class ReporteStockAlmacenSchema(Schema):
    nombre = fields.Str()
    tipo_combustible = fields.Str()
    capacidad = fields.Float()
    stock_actual = fields.Float()
    porcentaje_lleno = fields.Float()

class MachineHistoryItemSchema(Schema):
    fecha = fields.String() # Formatted date
    operador = fields.String()
    lectura_inicio = fields.Float()
    lectura_fin = fields.Float()
    recorrido = fields.Float()
    combustible_abastecido = fields.Float()
    observaciones = fields.String()

class MachineDetailSchema(Schema):
    # Vehicle Info
    placa = fields.String()
    nombre = fields.String()
    tipo = fields.String()
    tipo_medicion = fields.String()
    
    # KPI Stats
    total_horas_km = fields.Float()
    total_combustible = fields.Float()
    promedio_consumo = fields.Float(metadata={"description": "Gal/Hora o Gal/Km"})
    
    # History
    historial = fields.List(fields.Nested(MachineHistoryItemSchema))


class OperatorHistoryItemSchema(Schema):
    fecha = fields.String()
    vehiculo_nombre = fields.String()
    vehiculo_placa = fields.String()
    tipo_medicion = fields.String()
    recorrido = fields.Float()
    combustible_abastecido = fields.Float()
    observaciones = fields.String()

class OperatorDetailSchema(Schema):
    nombre = fields.String()
    dni = fields.String()
    
    total_jornadas = fields.Int()
    total_combustible = fields.Float()
    total_horas = fields.Float()
    total_km = fields.Float()
    promedio_gal_jornada = fields.Float()
    
    historial = fields.List(fields.Nested(OperatorHistoryItemSchema))

