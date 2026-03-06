from flask.views import MethodView
from flask_smorest import Blueprint, abort
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from mongoengine.errors import NotUniqueError, DoesNotExist
from models.user import UserModel
from schemas.user import UserSchema, LoginSchema, LoginResponseSchema

blp = Blueprint("Users", __name__, description="Gestión de usuarios y autenticación")

@blp.route("/users")
class UserList(MethodView):
    @blp.response(200, UserSchema(many=True))
    def get(self):
        """Lista todos los usuarios (Admins y Operadores)"""
        return UserModel.objects.all()

    @blp.arguments(UserSchema)
    @blp.response(201, UserSchema)
    def post(self, user_data):
        """Crear usuario (Admin requiere password, Operador no)"""
        
        role = user_data.get("role", "OPERADOR")
        
        if role == "ADMIN" and "password" not in user_data:
            abort(400, message="El rol ADMIN requiere una contraseña.")
            
        user = UserModel(
            dni=user_data["dni"],
            nombre=user_data["nombre"],
            role=role
        )
        
        if role == "ADMIN":
            user.set_password(user_data["password"])
        
        try:
            user.save()
        except NotUniqueError:
            abort(409, message="El DNI ya existe en el sistema.")
            
        return user

@blp.route("/auth/login")
class AuthLogin(MethodView):
    @blp.arguments(LoginSchema)
    @blp.response(200, LoginResponseSchema)
    def post(self, login_data):
        """Login: Genera JWT. ADMIN usa pass, OPERADOR solo valida existencia DNI"""
        
        try:
            user = UserModel.objects.get(dni=login_data["dni"])
        except DoesNotExist:
            abort(401, message="Usuario no encontrado.")

        # Validación Credenciales
        if user.role == "ADMIN":
            if "password" not in login_data or not user.check_password(login_data["password"]):
                abort(401, message="Credenciales inválidas.")
        elif user.role == "OPERADOR":
            # Operador pasa directo solo con DNI correcto
            pass
            
        # Generar Token
        # Guardamos en el token el ID y el ROL para usarlo en el futuro
        additional_claims = {"role": user.role, "nombre": user.nombre}
        access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
        
        return {"access_token": access_token, "user": user}
