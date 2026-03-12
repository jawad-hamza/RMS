# RMS Django Build

This workspace now contains a Django-first version of the restaurant management system.

Main pieces:
- `manage.py` and `config/` for the Django project
- `restaurant/` for models, API views, templates, static assets, and demo seeding
- `restaurant/static/restaurant/js/services.js` for the API-backed frontend service layer
- `restaurant/static/restaurant/js/main.js` for the touchscreen UI renderer

Planned API surface:
- `/api/v1/dashboard/summary/`
- `/api/v1/catalog/pos/`
- `/api/v1/categories/`
- `/api/v1/products/`
- `/api/v1/tables/`
- `/api/v1/staff-types/`
- `/api/v1/staff/`
- `/api/v1/orders/`
- `/api/v1/kitchen/queue/`
- `/api/v1/settings/current/`
- `/api/v1/settings/reset-demo/`

Setup once Python is available:
1. Create a virtual environment.
2. Install `requirements.txt`.
3. Run `python manage.py makemigrations restaurant`.
4. Run `python manage.py migrate`.
5. Run `python manage.py seed_demo`.
6. Run `python manage.py runserver`.
