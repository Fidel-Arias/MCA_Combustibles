from flask.views import MethodView
from flask_smorest import Blueprint, abort
from models.abastecimiento import AbastecimientoModel
from models.vehicle import VehicleModel
from models.warehouse import WarehouseModel, WarehouseTransactionModel
from schemas.abastecimiento import AbastecimientoInputSchema, AbastecimientoResponseSchema

blp = Blueprint("Abastecimientos", __name__, description="Gestión de combustible por Administrador")

@blp.route("/abastecimientos")
class AbastecimientoList(MethodView):
    @blp.response(200, AbastecimientoResponseSchema(many=True))
    def get(self):
        """Historial de cargas de combustible"""
        return AbastecimientoModel.objects.all().order_by('-fecha_hora')

    @blp.arguments(AbastecimientoInputSchema)
    @blp.response(201, AbastecimientoResponseSchema)
    def post(self, data):
        """Registrar abastecimiento (Admin) - Descuenta de Almacén"""
        
        # 1. Validar Vehículo
        try:
            vehiculo = VehicleModel.objects.get(id=data["vehiculo_id"])
        except:
            abort(404, message="Vehículo no encontrado")

        # 2. Validar Almacén correspondiente
        almacen = WarehouseModel.objects(tipo_combustible=vehiculo.tipo_combustible).first()
        if not almacen:
            abort(400, message=f"No hay almacén de {vehiculo.tipo_combustible}")
            
        # 3. Validar Stock
        cantidad = data["cantidad_galones"]
        if almacen.stock_actual < cantidad:
            abort(400, message="Stock insuficiente en almacén")

        # 4. Transacción de Salida de Almacén
        tx = WarehouseTransactionModel(
            warehouse=almacen,
            tipo_movimiento="SALIDA",
            cantidad_galones=cantidad,
            stock_antes=almacen.stock_actual,
            stock_despues=almacen.stock_actual - cantidad,
            referencia=f"Carga a {vehiculo.placa}"
        )
        tx.save()
        
        # Actualizar Almacén
        almacen.stock_actual -= cantidad
        almacen.save()

        # 5. Crear Registro de Abastecimiento
        abastecimiento = AbastecimientoModel(
            vehiculo=vehiculo,
            abastecedor_id=data["abastecedor_id"],
            cantidad_galones=cantidad,
            lectura_momento=vehiculo.lectura_actual, # Snapshot
            almacen_origen=almacen,
            observaciones=data.get("observaciones")
        )
        abastecimiento.save()
        
        # 6. Actualizar Vehículo (Combustible Actual)
        vehiculo.combustible_actual += cantidad
        vehiculo.save()
        
        return abastecimiento
