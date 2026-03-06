from flask import request
from datetime import datetime
from flask.views import MethodView
from flask_smorest import Blueprint, abort
from mongoengine.errors import ValidationError, DoesNotExist
from mongoengine.queryset.visitor import Q
from models.jornada import JornadaModel
from models.vehicle import VehicleModel
from models.user import UserModel
from models.warehouse import WarehouseModel, WarehouseTransactionModel
from schemas.jornada import (
    JornadaInicioSchema, 
    JornadaCierreSchema, 
    JornadaUpdateSchema, 
    JornadaResponseSchema, 
    PaginatedJornadaResponseSchema
)

blp = Blueprint("Jornadas", __name__, description="Ciclo completo: Apertura Admin -> Cierre Operador")

@blp.route("/jornadas")
class JornadaList(MethodView):
    @blp.response(200, PaginatedJornadaResponseSchema)
    def get(self):
        """Listar jornadas con Paginación y Búsqueda (Server-Side)"""
        try:
            from datetime import datetime, timedelta
            
            page = int(request.args.get('page', 1))
            limit_arg = request.args.get('limit')
            per_page = int(limit_arg) if limit_arg is not None else 10
            
            search = request.args.get('search', '').strip()
            estado = request.args.get('estado', '').upper()
            fecha_str = request.args.get('fecha', '').strip() # e.g. YYYY-MM-DD
            
            query = JornadaModel.objects.all().order_by('-fecha_inicio')

            if fecha_str:
                try:
                    # Parse local date string (assuming client sends YYYY-MM-DD)
                    # Create range for that entire day
                    start_date = datetime.strptime(fecha_str, '%Y-%m-%d')
                    end_date = start_date + timedelta(days=1)
                    
                    query = query.filter(fecha_inicio__gte=start_date, fecha_inicio__lt=end_date)
                except ValueError:
                    pass # Ignore invalid date format

            if estado and estado != "TODOS":
                query = query.filter(estado=estado)

            if search:
                # Búsqueda por Placa (Vehículo) o Nombre (Operador)
                # Necesitamos obtener los IDs de los documentos relacionados primero
                vehiculos_ids = VehicleModel.objects(placa__icontains=search).scalar('id')
                operadores_ids = UserModel.objects(nombre__icontains=search).scalar('id')
                
                query = query.filter(Q(vehiculo__in=vehiculos_ids) | Q(operador__in=operadores_ids))

            total = query.count()
            
            if per_page > 0:
                offset = (page - 1) * per_page
                items = query.skip(offset).limit(per_page)
                total_pages = (total + per_page - 1) // per_page
            else:
                items = query
                total_pages = 1
            
            return {
                "items": list(items),
                "total": total,
                "page": page,
                "per_page": per_page if per_page > 0 else total,
                "total_pages": total_pages
            }
        except Exception as e:
            abort(500, message=f"Error interno: {str(e)}")

    @blp.arguments(JornadaInicioSchema)
    @blp.response(201, JornadaResponseSchema)
    def post(self, data):
        """1. INICIO JORNADA (Admin): Asigna vehículo, operador y carga combustible"""
        
        # Validaciones de Existencia
        try:
            admin = UserModel.objects.get(id=data["admin_id"])
            if admin.role != "ADMIN":
                abort(403, message="El usuario autorizador debe ser ADMIN")
                
            vehiculo = VehicleModel.objects.get(id=data["vehiculo_id"])
            operador = UserModel.objects.get(id=data["operador_id"])
        except DoesNotExist:
            abort(404, message="Vehículo, Operador o Admin no encontrado")

        # Verificar si vehiculo ya tiene jornada abierta
        jornada_abierta = JornadaModel.objects(vehiculo=vehiculo, estado="ABIERTA").first()
        if jornada_abierta:
            abort(409, message=f"El vehículo {vehiculo.placa} ya tiene una jornada en curso.")


        # 0. Determinar Fecha (Personalizada para regularización o UTC Now)
        fecha_start_val = data.get("fecha_inicio")
        if not fecha_start_val:
            fecha_start_val = datetime.utcnow()

        cantidad = data["combustible_abastecido"]
        
        # Snapshot Stock Inicial (Antes de reabastecer)
        stock_inicial = vehiculo.combustible_actual

        # 1. Gestión de Almacén (Si hay carga)
        if cantidad > 0:
            almacen = WarehouseModel.objects(tipo_combustible=vehiculo.tipo_combustible).first()
            if not almacen or almacen.stock_actual < cantidad:
                abort(400, message=f"Sin stock suficiente de {vehiculo.tipo_combustible} en almacén.")
                
            # DescontarStock y Registrar Transacción
            tx = WarehouseTransactionModel(
                warehouse=almacen,
                tipo_movimiento="SALIDA",
                cantidad_galones=cantidad,
                stock_antes=almacen.stock_actual,
                stock_despues=almacen.stock_actual - cantidad,
                referencia=f"Abastecimiento a {vehiculo.placa} por {admin.nombre}",
                fecha=fecha_start_val # <--- IMPORTANTE: Usar la fecha de la jornada
            )
            tx.save()
            almacen.stock_actual -= cantidad
            almacen.save()
            
            # Actualizar Tanque Vehículo
            vehiculo.combustible_actual += cantidad
            vehiculo.save()

        # 2. Crear Jornada (Lógica según tipo_medicion)
        estado_inicial = "ABIERTA"
            
        fecha_fin = None
        lectura_final = None
        recorrido = 0
        stock_final = None
        
        if vehiculo.tipo_medicion == "NINGUNO":
            # Para vehículos sin medición (ej. maquinaria estacionaria), el registro es inmediato y cerrado
            estado_inicial = "CERRADA"
            fecha_fin = fecha_start_val # Cierre inmediato (mismo tiempo que inicio)
            lectura_final = 0 # No aplica
            recorrido = 0 # No aplica
            stock_final = vehiculo.combustible_actual # Snapshot post-abastecimiento
        
        jornada = JornadaModel(
            admin=admin, 
            vehiculo=vehiculo,
            operador=operador,
            fecha_inicio=fecha_start_val,
            lectura_inicial=vehiculo.lectura_actual if vehiculo.tipo_medicion != "NINGUNO" else 0,
            combustible_abastecido=cantidad,
            stock_inicial=stock_inicial,
            stock_final=stock_final, # Solo si es NINGUNO
            observaciones_inicio=data.get("observaciones"),
            estado=estado_inicial,
            fecha_fin=fecha_fin,
            lectura_final=lectura_final,
            recorrido_o_horas=recorrido
        )
        jornada.save()
        
        return jornada

@blp.route("/jornadas/<string:jornada_id>")
class JornadaIndividual(MethodView):
    @blp.response(200, JornadaResponseSchema)
    def get(self, jornada_id):
        """Obtener una jornada específica"""
        try:
            return JornadaModel.objects.get(id=jornada_id)
        except DoesNotExist:
            abort(404, message="Jornada no encontrada")

    @blp.arguments(JornadaUpdateSchema)
    @blp.response(200, JornadaResponseSchema)
    def put(self, data, jornada_id):
        """CORREGIR JORNADA (Admin): Permite editar lectura final, operador y abastecimiento"""
        try:
            jornada = JornadaModel.objects.get(id=jornada_id)
        except DoesNotExist:
            abort(404, message="Jornada no encontrada")

        # 1. Cambio de Operador (Solo si ABIERTA, cambiar operador en CERRADA es raro pero posible si fue error de registro)
        # Permitimos cambio en calquier estado si fue error administrativo
        if "operador_id" in data and str(jornada.operador.id) != data["operador_id"]:
            try:
                nuevo_op = UserModel.objects.get(id=data["operador_id"])
                # Verificar si el nuevo operador ya tiene jornada abierta (Solo relevante si la jornada actual está abierta)
                if jornada.estado == "ABIERTA":
                    ja = JornadaModel.objects(operador=nuevo_op, estado="ABIERTA", id__ne=jornada_id).first()
                    if ja:
                        abort(409, message=f"El operador {nuevo_op.nombre} ya tiene otra jornada abierta.")
                jornada.operador = nuevo_op
            except DoesNotExist:
                abort(404, message="Nuevo operador no encontrado")

        # 2. Corrección de Abastecimiento (Afecta Stock Almacén y Vehículo)
        if "combustible_abastecido" in data:
            nueva_cant = float(data["combustible_abastecido"])
            vieja_cant = float(jornada.combustible_abastecido)
            diff = nueva_cant - vieja_cant

            if diff != 0:
                vehiculo = jornada.vehiculo
                almacen = WarehouseModel.objects(tipo_combustible=vehiculo.tipo_combustible).first()
                
                if not almacen:
                    abort(404, message="No se encontró almacén para este tipo de combustible")

                if diff > 0 and almacen.stock_actual < diff:
                    abort(400, message=f"No hay stock suficiente en almacén para aumentar en {diff} Gal.")

                # Reajustar Almacén
                almacen.stock_actual -= diff
                almacen.save()

                # Reajustar Vehículo
                vehiculo.combustible_actual += diff
                vehiculo.save()

                # Registrar Corrección
                tx = WarehouseTransactionModel(
                    warehouse=almacen,
                    tipo_movimiento="AJUSTE",
                    cantidad_galones=abs(diff),
                    stock_antes=almacen.stock_actual + diff,
                    stock_despues=almacen.stock_actual,
                    referencia=f"CORRECCIÓN: Jornada {jornada.id} ({vehiculo.placa}). De {vieja_cant} a {nueva_cant} Gal.",
                    fecha=jornada.fecha_inicio # Vincular a la fecha original
                )
                tx.save()
                
                jornada.combustible_abastecido = nueva_cant

        # 3. Corrección de Lectura Final (Solo jornadas CERRADA)
        if "lectura_final" in data and jornada.estado == "CERRADA":
            nueva_lectura = float(data["lectura_final"])
            vieja_lectura = jornada.lectura_final
            
            if nueva_lectura != vieja_lectura:
                if nueva_lectura < jornada.lectura_inicial:
                     abort(400, message=f"La lectura final no puede ser menor a la inicial ({jornada.lectura_inicial})")
                
                vehiculo = jornada.vehiculo
                
                # Calcular Recorrido
                nuevo_recorrido = nueva_lectura - jornada.lectura_inicial
                viejo_recorrido = jornada.recorrido_o_horas
                
                # Recalcular Consumo si aplica
                if vehiculo.factor_consumo > 0:
                    delta_recorrido = nuevo_recorrido - viejo_recorrido
                    
                    if vehiculo.tipo_medicion == "ODOMETRO":
                        delta_consumo = (delta_recorrido / vehiculo.factor_consumo) * 1.05
                    else:
                         # Consumo = Recorrido * Factor * 1.05
                        delta_consumo = delta_recorrido * vehiculo.factor_consumo * 1.05
                    
                    vehiculo.combustible_actual -= delta_consumo
                    if vehiculo.combustible_actual < 0: vehiculo.combustible_actual = 0
                
                # Actualizar Vehículo -> Lectura Actual
                # Verificar si es la última jornada cerrada para actualizar la lectura maestra
                ultima_jornada = JornadaModel.objects(vehiculo=vehiculo, estado="CERRADA").order_by('-fecha_fin').first()
                if ultima_jornada and ultima_jornada.id == jornada.id:
                    vehiculo.lectura_actual = nueva_lectura
                
                vehiculo.save()
                
                # Actualizar Jornada
                jornada.lectura_final = nueva_lectura
                jornada.recorrido_o_horas = nuevo_recorrido
                # No actualizamos stock_final histórico ya que es un snapshot, pero podríamos. Dejémoslo como estaba al cierre.

        if "observaciones" in data:
            # Si cerrada, actualiza observaciones fin, si abierta inicio?
            # Simplifiquemos: Admin siempre edita 'observaciones_inicio' o 'fin'?
            # El schema tiene 'observaciones' generico. Asumamos que edita la nota principal del cierre si esta cerrada.
            if jornada.estado == "CERRADA":
                 jornada.observaciones_fin = data["observaciones"]
            else:
                 jornada.observaciones_inicio = data["observaciones"]

        jornada.save()
        return jornada

    def delete(self, jornada_id):
        """CANCELAR JORNADA (Admin): Elimina la jornada y devuelve el combustible al almacén"""
        try:
            jornada = JornadaModel.objects.get(id=jornada_id)
        except DoesNotExist:
            abort(404, message="Jornada no encontrada")

        if jornada.estado != "ABIERTA":
            abort(400, message="No se puede eliminar una jornada que ya ha sido cerrada.")

        # Devolver Combustible si hubo abastecimiento
        cantidad = jornada.combustible_abastecido
        if cantidad > 0:
            vehiculo = jornada.vehiculo
            almacen = WarehouseModel.objects(tipo_combustible=vehiculo.tipo_combustible).first()
            
            if almacen:
                # Reajustar Almacén
                almacen.stock_actual += cantidad
                almacen.save()

                # Reajustar Vehículo
                vehiculo.combustible_actual -= cantidad
                if vehiculo.combustible_actual < 0: vehiculo.combustible_actual = 0
                vehiculo.save()

                # Registrar Devolución
                tx = WarehouseTransactionModel(
                    warehouse=almacen,
                    tipo_movimiento="DEVOLUCION",
                    cantidad_galones=cantidad,
                    stock_antes=almacen.stock_actual - cantidad,
                    stock_despues=almacen.stock_actual,
                    referencia=f"CANCELACIÓN: Jornada {jornada.id} ({vehiculo.placa}). Devuelto por Admin.",
                    fecha=jornada.fecha_inicio # Vincular a la fecha original
                )
                tx.save()

        jornada.delete()
        return {"message": "Jornada eliminada y stock reajustado."}, 200

@blp.route("/jornadas/active/<string:user_id>")
class JornadaActive(MethodView):
    @blp.response(200, JornadaResponseSchema)
    def get(self, user_id):
        """Obtener la jornada ABIERTA asignada a un Operador (por ID)"""
        jornada = JornadaModel.objects(operador=user_id, estado="ABIERTA").first()
        if not jornada:
            abort(404, message="Sin jornada activa.")
        return jornada

@blp.route("/jornadas/<string:jornada_id>/cerrar")
class JornadaCierre(MethodView):
    @blp.arguments(JornadaCierreSchema)
    @blp.response(200, JornadaResponseSchema)
    def post(self, data, jornada_id):
        """2. CIERRE JORNADA (Operador): Registra lectura final"""
        
        try:
            jornada = JornadaModel.objects.get(id=jornada_id)
        except DoesNotExist:
            abort(404, message="Jornada no encontrada")
            
        if jornada.estado != "ABIERTA":
            abort(400, message="Jornada ya cerrada")
            
        try:
            # Lógica de cierre (Calcula recorrido/horas y cambia estado)
            jornada.cerrar_jornada(
                data["lectura_final"], 
                data.get("observaciones"),
                data.get("evidencia_url")
            )
            
            # Actualizar Vehículo - Lectura
            vehiculo = jornada.vehiculo
            vehiculo.lectura_actual = jornada.lectura_final
            
            # Consumo Lógico
            # Consumo Lógico con Margen de Error (5%)
            if vehiculo.factor_consumo > 0 and jornada.recorrido_o_horas > 0:
                consumo_teorico = 0
                if vehiculo.tipo_medicion == "ODOMETRO":
                    # Factor = Km/Gal -> Consumo = Recorrido / Factor
                    consumo_teorico = jornada.recorrido_o_horas / vehiculo.factor_consumo
                else:
                    # Factor = Gal/Hora -> Consumo = Horas * Factor
                    consumo_teorico = jornada.recorrido_o_horas * vehiculo.factor_consumo

                margen_error = consumo_teorico * 0.05
                consumo_total = consumo_teorico + margen_error
                
                vehiculo.combustible_actual -= consumo_total
                if vehiculo.combustible_actual < 0: vehiculo.combustible_actual = 0
                
            vehiculo.save()
            
            # Snapshot Stock Final (Despues de consumo)
            jornada.stock_final = vehiculo.combustible_actual
            jornada.save()
            
        except ValueError as e:
            abort(400, message=str(e))
            
        return jornada
