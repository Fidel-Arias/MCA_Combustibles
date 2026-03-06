from marshmallow import Schema, fields, validate, validates

class UserSchema(Schema):
    id = fields.Str(dump_only=True)
    dni = fields.Str(required=True, validate=validate.Length(min=8))
    nombre = fields.Str(required=True)
    role = fields.Str(validate=validate.OneOf(["ADMIN", "OPERADOR"]), load_default="OPERADOR")
    password = fields.Str(load_only=True, required=False)

class LoginSchema(Schema):
    dni = fields.Str(required=True)
    password = fields.Str(required=False)

class LoginResponseSchema(Schema):
    access_token = fields.Str(dump_only=True)
    user = fields.Nested(UserSchema, dump_only=True)
