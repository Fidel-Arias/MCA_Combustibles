import os
from flask import request, url_for, send_from_directory, current_app
from flask.views import MethodView
from flask_smorest import Blueprint, abort
from werkzeug.utils import secure_filename
import uuid

blp = Blueprint("Uploads", __name__, description="Carga de archivos")

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@blp.route("/upload")
class UploadFile(MethodView):
    def post(self):
        """Subir una imagen"""
        if 'file' not in request.files:
            abort(400, message="No file part")
        
        file = request.files['file']
        
        if file.filename == '':
            abort(400, message="No selected file")
            
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            # Make unique
            unique_filename = f"{uuid.uuid4().hex}_{filename}"
            
            upload_folder = os.path.join(current_app.root_path, 'uploads')
            if not os.path.exists(upload_folder):
                os.makedirs(upload_folder)
                
            file.save(os.path.join(upload_folder, unique_filename))
            
            # Return the URL
            file_url = f"/uploads/{unique_filename}"
            return {"url": file_url}, 201
            
        abort(400, message="File type not allowed")

@blp.route("/uploads/<path:filename>")
class GetFile(MethodView):
    def get(self, filename):
        """Servir archivos subidos"""
        upload_folder = os.path.join(current_app.root_path, 'uploads')
        return send_from_directory(upload_folder, filename)
