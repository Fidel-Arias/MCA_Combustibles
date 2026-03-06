from flask import request
from datetime import datetime, timedelta
from flask.views import MethodView
from flask_smorest import Blueprint, abort
from models.warehouse import WarehouseModel, WarehouseTransactionModel
from schemas.warehouse import WarehouseSchema, WarehouseRefillSchema, TransactionSchema

blp = Blueprint("Warehouse", __name__, description="Gestión de Almacén de Combustible")

@blp.route("/warehouses")
class WarehouseList(MethodView):
    @blp.response(200, WarehouseSchema(many=True))
    def get(self):
        """Listar tanques/almacenes"""
        # Inicializar tanques por defecto si no existen
        if WarehouseModel.objects.count() == 0:
            WarehouseModel(nombre="Tanque Diesel", tipo_combustible="PETROLEO", capacidad_maxima=999999, stock_actual=0).save()
            WarehouseModel(nombre="Tanque Gasolina", tipo_combustible="GASOLINA", capacidad_maxima=999999, stock_actual=0).save()
            
        return WarehouseModel.objects.all()

@blp.route("/warehouses/<string:warehouse_id>/refill")
class WarehouseRefill(MethodView):
    @blp.arguments(WarehouseRefillSchema)
    @blp.response(200, WarehouseSchema)
    def post(self, data, warehouse_id):
        """Abastecer (llenar) el tanque central"""
        try:
            warehouse = WarehouseModel.objects.get(id=warehouse_id)
        except:
            abort(404, message="Almacén no encontrado")
            
        cantidad = data["cantidad"]
        
        # Validación de capacidad removida por requerimiento (sin límite)
            
        # Registrar Transacción
        tx = WarehouseTransactionModel(
            warehouse=warehouse,
            tipo_movimiento="INGRESO",
            cantidad_galones=cantidad,
            stock_antes=warehouse.stock_actual,
            stock_despues=warehouse.stock_actual + cantidad,
            referencia=data["referencia"]
        )
        tx.save()
        
        # Actualizar Warehouse
        warehouse.stock_actual += cantidad
        warehouse.save()
        
        return warehouse

@blp.route("/warehouses/<string:warehouse_id>/transactions")
class WarehouseHistory(MethodView):
    @blp.response(200, TransactionSchema(many=True))
    def get(self, warehouse_id):
        """Ver historial de movimientos de un tanque"""
        return WarehouseTransactionModel.objects(warehouse=warehouse_id).order_by('-fecha')
@blp.route("/warehouses/stats/outflow")
class WarehouseOutflowStats(MethodView):
    def get(self):
        """Reporte de nivel de stock diario (Evolución de inventario)"""
        try:
            from datetime import time
            
            # Parámetros de Rango
            start_str = request.args.get('start_date')
            end_str = request.args.get('end_date')
            
            if start_str and end_str:
                start_date = datetime.strptime(start_str, '%Y-%m-%d')
                end_date = datetime.strptime(end_str, '%Y-%m-%d')
            else:
                now = datetime.utcnow()
                start_date = now - timedelta(days=6)
                end_date = now

            # Obtener todos los almacenes
            warehouses = WarehouseModel.objects.all()
            
            daily_stats = []
            current_day = start_date
            
            # Iterar cada día en el rango para obtener el balance al final del día
            while current_day <= end_date:
                day_start = datetime.combine(current_day, time.min)
                day_end = datetime.combine(current_day, time.max)
                
                day_entry = {
                    "date": current_day.strftime("%Y-%m-%d"),
                    "day_name": current_day.strftime("%A"),
                    "isPurchaseDay": False # Flag general
                }
                
                for w in warehouses:
                    # 1. Buscar si hubo una COMPRA (INGRESO) este día
                    compra = WarehouseTransactionModel.objects(
                        warehouse=w,
                        tipo_movimiento="INGRESO",
                        fecha__gte=day_start,
                        fecha__lte=day_end
                    ).first()
                    
                    if compra:
                        day_entry["isPurchaseDay"] = True
                        day_entry[f"refill_{w.nombre}"] = True # Específico por tanque
                        day_entry[f"refill_qty_{w.nombre}"] = compra.cantidad_galones

                    # 2. Buscar la ULTIMA transacción hasta el final de este día (Stock de cierre)
                    last_tx = WarehouseTransactionModel.objects(
                        warehouse=w,
                        fecha__lte=day_end
                    ).order_by('-fecha', '-id').first()
                    
                    if last_tx:
                        day_entry[w.nombre] = last_tx.stock_despues
                    else:
                        day_entry[w.nombre] = 0
                
                daily_stats.append(day_entry)
                current_day += timedelta(days=1)
            
            return daily_stats
            
        except Exception as e:
            abort(500, message=f"Error generando stats de inventario: {str(e)}")
