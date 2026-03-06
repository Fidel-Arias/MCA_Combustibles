from flask import request
from flask.views import MethodView
from flask_smorest import Blueprint, abort
from mongoengine.errors import NotUniqueError, ValidationError, DoesNotExist
from models.vehicle import VehicleModel
from models.jornada import JornadaModel
from schemas.vehicle import VehicleSchema

blp = Blueprint("Vehicles", __name__, description="Operaciones sobre vehículos")

@blp.route("/vehicles")
class VehicleList(MethodView):
    @blp.response(200, VehicleSchema(many=True))
    def get(self):
        """Lista todos los vehículos"""
        vehicles = list(VehicleModel.objects.all())
        
        # 1. OPTIMIZACIÓN: Aggregation para obtener la última jornada con abastecimiento por vehículo
        #    Esto reemplaza hacer una consulta por CADA vehículo.
        pipeline = [
            { "$match": { "combustible_abastecido": { "$gt": 0 } } },
            { "$sort": { "fecha_inicio": -1 } },
            { "$group": {
                "_id": "$vehiculo",
                "last_jornada": { "$first": "$$ROOT" }
            }}
        ]
        
        # Ejecutar pipeline
        try:
            last_refuels_raw = list(JornadaModel.objects.aggregate(*pipeline))
        except Exception as e:
            print(f"Error en aggregation: {e}")
            last_refuels_raw = []

        # Crear mapa { vehicle_id_str: jornada_data }
        refuel_map = {}
        operator_ids = set()
        
        for item in last_refuels_raw:
            v_id = str(item['_id'])
            jornada = item['last_jornada']
            refuel_map[v_id] = jornada
            if 'operador' in jornada and jornada['operador']:
                operator_ids.add(jornada['operador'])

        # 2. OPTIMIZACIÓN: Fetch de todos los operadores necesarios en UNA sola consulta
        #    Usamos in_bulk que devuelve un dict { id: Document }
        from models.user import UserModel
        operators_cache = {}
        if operator_ids:
            try:
                # Mongoengine in_bulk recibe una lista de ids
                operators_cache = UserModel.objects.in_bulk(list(operator_ids))
            except Exception as e:
                print(f"Error fetching operators: {e}")

        # 3. Ensamblar respuesta en Memoria (muy rápido)
        for v in vehicles:
            v_id = str(v.id)
            if v_id in refuel_map:
                row = refuel_map[v_id]
                op_id = row.get('operador')
                op_name = "Desconocido"
                
                # Buscar nombre en caché
                if op_id and op_id in operators_cache:
                    op_name = operators_cache[op_id].nombre
                
                v.last_refuel_info = {
                    "fecha": row.get('fecha_inicio'),
                    "cantidad": row.get('combustible_abastecido'),
                    "operador": op_name
                }
            else:
                v.last_refuel_info = None
            
        return vehicles

    @blp.arguments(VehicleSchema)
    @blp.response(201, VehicleSchema)
    def post(self, vehicle_data):
        """Registra un nuevo vehículo"""
        # Marshmallow ya ha validado, pero MongoEngine mapea el objeto
        # El schema tiene 'lectura_final' y 'combustible_inicial', que marshmallow mapea a 'lectura_actual' y 'combustible_actual'
        
        vehicle = VehicleModel(**vehicle_data)
        
        try:
            vehicle.save()
        except NotUniqueError:
            abort(409, message="Ya existe un vehículo con esa placa.")
        except ValidationError as err:
            abort(400, message=f"Error de validación: {err}")
            
        return vehicle

@blp.route("/vehicles/<string:vehicle_id>")
class Vehicle(MethodView):
    @blp.response(200, VehicleSchema)
    def get(self, vehicle_id):
        """Obtiene un vehículo por ID (ObjectId)"""
        try:
            return VehicleModel.objects.get(id=vehicle_id)
        except (DoesNotExist, ValidationError):
            abort(404, message="Vehículo no encontrado.")
        
    @blp.arguments(VehicleSchema)
    @blp.response(200, VehicleSchema)
    def put(self, vehicle_data, vehicle_id):
        """Actualiza un vehículo existente"""
        try:
            vehicle = VehicleModel.objects.get(id=vehicle_id)
            
            # Update fields
            for key, value in vehicle_data.items():
                setattr(vehicle, key, value)
                
            vehicle.save()
            return vehicle
            
        except DoesNotExist:
            abort(404, message="Vehículo no encontrado.")
        except NotUniqueError:
            abort(409, message="Ya existe un vehículo con esa placa.")

    def delete(self, vehicle_id):
        """Elimina un vehículo"""
        try:
            vehicle = VehicleModel.objects.get(id=vehicle_id)
            vehicle.delete()
        except (DoesNotExist, ValidationError):
            abort(404, message="Vehículo no encontrado.")
            
        return {"message": "Vehículo eliminado"}

@blp.route("/vehicles/batch-upload")
class VehicleBatchUpload(MethodView):
    def post(self):
        """Carga masiva de vehículos desde CSV"""
        if 'file' not in request.files:
            abort(400, message="No se encontró el archivo.")
            
        file = request.files['file']
        if file.filename == '':
            abort(400, message="No se seleccionó ningún archivo.")

        if not file.filename.endswith('.csv'):
            abort(400, message="El archivo debe ser un CSV.")

        import csv
        import io

        file_content = file.stream.read()
        try:
            text_content = file_content.decode("utf-8")
        except UnicodeDecodeError:
            # Fallback para archivos guardados en excel (Latin-1 / Windows-1252)
            text_content = file_content.decode("latin-1")

        stream = io.StringIO(text_content, newline=None)
        
        # Normalizar headers (quitar BOM, espacios, lower)
        # Para DictReader es complicado cambiar headers al vuelo si no le pasamos fieldnames.
        # Mejor leemos todo, limpiamos la primera fila y re-creamos el reader.
        
        import re
        
        # Leemos todo a lista de lineas
        lines = stream.getvalue().splitlines()
        if not lines:
             abort(400, message="El archivo está vacío.")
             
        # Detectar delimitador con la primera linea
        first_line = lines[0]
        delimiter = ';' if ';' in first_line else ','
        
        # Limpiar headers en la primera linea
        # Quitamos caracteres no alfanuméricos del inicio (BOM) y espacios
        headers = first_line.split(delimiter)
        clean_headers = []
        for h in headers:
            # Quitamos comillas si existen y espacios
            h = h.strip().replace('"', '').replace("'", "")
            # Quitamos BOM y caracteres raros al inicio
            h = re.sub(r'^[^\w]+', '', h) 
            clean_headers.append(h.lower())
            
        print(f"DEBUG HEADERS DETECTADOS: {clean_headers}")

        csv_input = csv.DictReader(lines[1:], fieldnames=clean_headers, delimiter=delimiter)
        
        created_count = 0
        errors = []
        
        for row in csv_input:
            # Debug primera fila
            if created_count == 0 and len(errors) == 0:
                 print(f"DEBUG PRIMER ROW: {row}")

            try:
                # Validar y convertir datos
                
                # Mapeo de campos requeridos
                # Esperamos headers: placa, nombre, tipo_transito, tipo_combustible, tipo_medicion, capacidad_tanque, factor_consumo, lectura_inicial, lectura_actual, combustible_actual
                
                # Normalización básica
                tipo_medicion = row.get('tipo_medicion', 'NINGUNO').upper().strip()
                
                # Manejo robusto de lecturas
                # Si viene lectura_actual pero no inicial, asumimos inicial = actual (empieza el seguimiento)
                # Si viene inicial pero no actual, asumimos actual = inicial
                
                def safe_float(val, default=0.0):
                    if not val:
                        return default
                    try:
                        return float(val)
                    except ValueError:
                        return default

                val_lectura_act = safe_float(row.get('lectura_actual'))
                
                # Logic for lectura_inicial
                raw_lect_init = row.get('lectura_inicial')
                if raw_lect_init and raw_lect_init.strip():
                     val_lectura_init = safe_float(raw_lect_init)
                else:
                     val_lectura_init = val_lectura_act
                
                vehicle_data = {
                    "placa": row.get('placa', '').strip(),
                    "nombre": row.get('nombre', '').strip(),
                    "tipo_transito": row.get('tipo_transito', 'LINEA_BLANCA').upper().strip(),
                    "tipo_combustible": row.get('tipo_combustible', 'GASOLINA').upper().strip(),
                    "tipo_medicion": tipo_medicion,
                    "capacidad_tanque": safe_float(row.get('capacidad_tanque')),
                    "factor_consumo": safe_float(row.get('factor_consumo')),
                    "lectura_inicial": val_lectura_init,
                    "lectura_actual": val_lectura_act,
                    "combustible_actual": safe_float(row.get('combustible_actual'))
                }
                
                # Validaciones extras manuales o dejar que mongoengine valide
                if not vehicle_data['placa']:
                    raise ValueError("Placa vacía")
                    
                vehicle = VehicleModel(**vehicle_data)
                vehicle.save()
                created_count += 1
                
            except Exception as e:
                errors.append(f"Error en placa '{row.get('placa', 'desconocida')}': {str(e)}")
                
        return {
            "message": "Carga procesada",
            "created": created_count,
            "errors": errors
        }, 200
