from flask.views import MethodView
from flask_smorest import Blueprint
from models.user import UserModel
from models.vehicle import VehicleModel
from models.jornada import JornadaModel
from models.warehouse import WarehouseModel, WarehouseTransactionModel
from schemas.warehouse import TransactionSchema, PaginatedTransactionSchema
from schemas.reporte import ReporteConsumoSchema, ReporteStockAlmacenSchema, MachineDetailSchema, OperatorDetailSchema
from mongoengine.queryset.visitor import Q

blp = Blueprint("Reportes", __name__, description="Dashboard y métricas de consumo")

@blp.route("/reportes/consumo-vehiculos")
class ReporteConsumo(MethodView):
    @blp.response(200, ReporteConsumoSchema(many=True))
    def get(self):
        """Reporte de Rendimiento por Vehículo"""
        # Este es un reporte calculado al vuelo. Para producción masiva se recomienda aggregations de Mongo.
        
        # 1. Recuperar todos los vehículos en una consulta
        vehiculos = list(VehicleModel.objects.all())
        
        # 2. Aggregation Pipeline para calcular totales de UNA SOLA VEZ
        #    Agrupa por vehiculo y suma combustible y recorrido (condicional a CERRADA)
        pipeline = [
            {
                "$group": {
                    "_id": "$vehiculo",
                    "total_combustible": { "$sum": "$combustible_abastecido" },
                    "total_recorrido": { 
                        "$sum": { 
                            "$cond": [{ "$eq": ["$estado", "CERRADA"] }, "$recorrido_o_horas", 0] 
                        } 
                    }
                }
            }
        ]
        
        try:
            stats_raw = list(JornadaModel.objects.aggregate(*pipeline))
        except Exception as e:
            print(f"Error aggregation reportes: {e}")
            stats_raw = []
            
        # 3. Mapear resultados { vehicle_id_str: { combustible, recorrido } }
        stats_map = {}
        for item in stats_raw:
            v_id = str(item['_id'])
            stats_map[v_id] = {
                "combustible": item.get('total_combustible', 0),
                "recorrido": item.get('total_recorrido', 0)
            }
            
        resultados = []
        
        # 4. Construir respuesta iterando vehículos (En memoria)
        for v in vehiculos:
            v_id = str(v.id)
            stat = stats_map.get(v_id, {"combustible": 0, "recorrido": 0})
            
            total_galones = stat['combustible']
            total_recorrido = stat['recorrido']
            
            # Calculo Rendimiento
            rendimiento_real = 0
            if total_galones > 0:
                rendimiento_real = total_recorrido / total_galones
                
            rendimiento_teorico = 0
            if v.factor_consumo and v.factor_consumo > 0:
                 # Asumiendo factor = Galones/Hora, Rendimiento = 1/Factor (Horas/Galon)
                 # Si el usuario usa Km/Galon directo, ajustarlo aqui.
                 # Por ahora mantenemos la logica anterior: 1 / factor
                 rendimiento_teorico = 1 / v.factor_consumo

            resultados.append({
                "placa": v.placa,
                "tipo_combustible": v.tipo_combustible,
                "total_recorrido": round(total_recorrido, 2),
                "total_combustible_abastecido": round(total_galones, 2),
                "rendimiento_real": round(rendimiento_real, 2),
                "rendimiento_teorico": round(rendimiento_teorico, 2),
                "desviacion": 0 
            })
            
        return resultados

@blp.route("/reportes/stock-tanques")
class ReporteAlmacen(MethodView):
    @blp.response(200, ReporteStockAlmacenSchema(many=True))
    def get(self):
        """Estado actual de los tanques"""
        almacenes = WarehouseModel.objects.all()
        data = []
        for a in almacenes:
            pct = 0
            if a.capacidad_maxima > 0:
                pct = (a.stock_actual / a.capacidad_maxima) * 100
                
            data.append({
                "nombre": a.nombre,
                "tipo_combustible": a.tipo_combustible,
                "capacidad": a.capacidad_maxima,
                "stock_actual": a.stock_actual,
                "porcentaje_lleno": round(pct, 1)
            })
        return data

@blp.route("/reportes/almacen/stats")
class ReporteAlmacenStats(MethodView):
    def get(self):
        """Estadísticas diarias de Ingresos vs Egresos para el Kardex"""
        try:
            from datetime import datetime, timedelta
            now = datetime.utcnow()
            # Ultimos 30 dias
            start_date = now - timedelta(days=30)
            
            pipeline = [
                {
                    "$match": {
                        "fecha": {"$gte": start_date}
                    }
                },
                {
                    "$group": {
                        "_id": {
                            "date": {"$dateToString": {"format": "%Y-%m-%d", "date": "$fecha"}},
                            "tipo": "$tipo_movimiento"
                        },
                        "cantidad": {"$sum": "$cantidad_galones"}
                    }
                }
            ]
            
            raw_data = list(WarehouseTransactionModel.objects.aggregate(pipeline))
            
            # Post-Process: { "2024-01-01": { day: "...", ingresos: 0, egresos: 0 } }
            processed = {}
            for item in raw_data:
                date_str = item["_id"]["date"]
                tipo = item["_id"]["tipo"]
                cant = item["cantidad"]
                
                if date_str not in processed:
                    processed[date_str] = {"date": date_str, "ingresos": 0, "egresos": 0}
                
                if tipo in ["INGRESO", "DEVOLUCION"]:
                    processed[date_str]["ingresos"] += cant
                elif tipo in ["SALIDA", "AJUSTE"]: 
                    # Consideramos AJUSTE como salida por simplicidad en este reporte visual
                    processed[date_str]["egresos"] += cant
            
            # Convert to sorted list
            final_data = sorted(list(processed.values()), key=lambda x: x['date'])
            return final_data
            
        except Exception as e:
            abort(500, message=str(e))

@blp.route("/reportes/almacen/movimientos")
class ReporteAlmacenMovimientos(MethodView):
    @blp.response(200, PaginatedTransactionSchema)
    def get(self):
        """Listado de todos los movimientos de almacén (Paginado)"""
        try:
            from flask import request
            page = int(request.args.get('page', 1))
            limit = int(request.args.get('limit', 10))
            
            queryset = WarehouseTransactionModel.objects.all().order_by('-fecha')
            
            total = queryset.count()
            skip = (page - 1) * limit
            items = queryset.skip(skip).limit(limit)
            
            total_pages = (total + limit - 1) // limit
            
            return {
                "items": items,
                "total": total,
                "page": page,
                "per_page": limit,
                "total_pages": total_pages
            }
        except Exception as e:
            abort(500, message=str(e))

@blp.route("/reportes/maquina/<string:vehicle_id>")
class ReporteMaquina(MethodView):
    @blp.response(200, MachineDetailSchema)
    def get(self, vehicle_id):
        """Reporte DETALLADO por Máquina (KPIs + Historial)"""
        try:
            v = VehicleModel.objects.get(id=vehicle_id)
        except DoesNotExist:
             abort(404, message="Vehículo no encontrado")

        # Fetch Jornadas (Cerradas) para el historial
        jornadas = list(JornadaModel.objects(vehiculo=v, estado="CERRADA").order_by('-fecha_inicio'))
        
        # Calculate Stats using efficient DB queries instead of iterating objects twice
        total_recorrido = JornadaModel.objects(vehiculo=v, estado="CERRADA").sum('recorrido_o_horas')
        total_combustible = JornadaModel.objects(vehiculo=v).sum('combustible_abastecido')

        # Avg Consumption (Gal/Hr)
        promedio = 0
        if total_recorrido > 0 and total_combustible > 0:
            if v.tipo_medicion == "ODOMETRO":
                # Km por Galón (Estándar Volquetes)
                promedio = total_recorrido / total_combustible
            else:
                # Galones por Hora
                promedio = total_combustible / total_recorrido

        # OPTIMIZATION: Fetch operators in bulk to avoid N+1 queries in the loop
        operator_ids = {j.operador.id for j in jornadas if j.operador}
        operators_cache = {}
        if operator_ids:
            operators_cache = UserModel.objects.in_bulk(list(operator_ids))

        # Prepare History List
        historial = []
        for j in jornadas:
            op_name = "Desconocido"
            if j.operador:
                # Use cache
                op = operators_cache.get(j.operador.id)
                if op:
                    op_name = op.nombre
            
            historial.append({
                "fecha": j.fecha_inicio.strftime("%Y-%m-%d %H:%M"),
                "operador": op_name,
                "lectura_inicio": j.lectura_inicial,
                "lectura_fin": j.lectura_final,
                "recorrido": j.recorrido_o_horas,
                "combustible_abastecido": j.combustible_abastecido,
                "observaciones": j.observaciones_fin or j.observaciones_inicio or ""
            })

        return {
            "placa": v.placa,
            "nombre": v.nombre,
            "tipo": v.tipo_transito, # Or tipo_combustible / nombre... using 'tipo_transito' as generic type field for now 
            "tipo_medicion": v.tipo_medicion,
            "total_horas_km": round(total_recorrido, 2),
            "total_combustible": round(total_combustible, 2),
            "promedio_consumo": round(promedio, 2),
            "historial": historial
        }

@blp.route("/reportes/operador/<string:operator_id>")
class ReporteOperador(MethodView):
    @blp.response(200, OperatorDetailSchema)
    def get(self, operator_id):
        """Reporte DETALLADO por Operador (Total y Desglose)"""
        try:
            op = UserModel.objects.get(id=operator_id)
        except DoesNotExist:
            abort(404, message="Operador no encontrado")

        # Fetch All Closed Jornadas
        jornadas = list(JornadaModel.objects(operador=op, estado="CERRADA").order_by('-fecha_inicio'))
        
        # OPTIMIZATION: Fetch vehicles in bulk
        vehicle_ids = {j.vehiculo.id for j in jornadas if j.vehiculo}
        vehicles_cache = {}
        if vehicle_ids:
             vehicles_cache = VehicleModel.objects.in_bulk(list(vehicle_ids))

        # Stats
        total_combustible = 0.0
        total_horas = 0.0
        total_km = 0.0
        
        historial = []
        
        for j in jornadas:
            # Stats Accumulation
            total_combustible += j.combustible_abastecido
            
            # Resolve vehicle from cache
            vehiculo = None
            if j.vehiculo:
                vehiculo = vehicles_cache.get(j.vehiculo.id)

            tipo_med = vehiculo.tipo_medicion if vehiculo else "NINGUNO"
            
            if tipo_med == "HOROMETRO":
                total_horas += j.recorrido_o_horas
            elif tipo_med == "ODOMETRO":
                total_km += j.recorrido_o_horas
                
            # History Item
            historial.append({
                "fecha": j.fecha_inicio.strftime("%Y-%m-%d %H:%M"),
                "vehiculo_nombre": vehiculo.nombre if vehiculo else "Desconocido",
                "vehiculo_placa": vehiculo.placa if vehiculo else "-",
                "tipo_medicion": tipo_med,
                "recorrido": j.recorrido_o_horas,
                "combustible_abastecido": j.combustible_abastecido,
                "observaciones": j.observaciones_fin or j.observaciones_inicio or ""
            })

            
        return {
             "nombre": op.nombre,
             "dni": op.dni,
             "total_jornadas": len(jornadas),
             "total_combustible": round(total_combustible, 2),
             "total_horas": round(total_horas, 2),
             "total_km": round(total_km, 2),
             "promedio_gal_jornada": round(total_combustible / len(jornadas), 2) if len(jornadas) > 0 else 0,
             "historial": historial
        }
