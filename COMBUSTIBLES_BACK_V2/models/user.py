from db import db
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

class UserModel(db.Document):
    meta = {'collection': 'users'}

    # DNI será el identificador principal
    dni = db.StringField(required=True, unique=True, min_length=8) 
    nombre = db.StringField(required=True)
    
    # Rol define si necesita password
    role = db.StringField(required=True, choices=["ADMIN", "OPERADOR"], default="OPERADOR")
    
    # Solo obligatorio si es ADMIN
    password_hash = db.StringField(required=False)
    
    created_at = db.DateTimeField(default=datetime.utcnow)
    
    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        # Si no tiene password (OPERADOR), no puede autenticarse por esta vía
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)
