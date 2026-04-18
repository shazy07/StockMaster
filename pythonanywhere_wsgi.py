import sys
import os

# add your project directory to the sys.path
project_home = '/home/YOUR_USERNAME/YOUR_PROJECT_NAME/backend'
if project_home not in sys.path:
    sys.path = [project_home] + sys.path

# need to pass the FastAPI app to WSGI middleware
from a2wsgi import ASGIMiddleware
from app.main import app

# Create a WSGI application
application = ASGIMiddleware(app)
