# Restaurant Management System

A touch-first restaurant system built with Django: take orders, send them to the kitchen, and manage the menu, tables and staff.

![Order screen](docs/pos.png)

## Features

- **Order screen** for dine-in, takeaway and delivery, with product sizes and search
- **Kitchen queue** showing tickets waiting to be completed
- **Tables** and waiter or rider assignment
- **Back office** for categories, products, staff, reports and settings
- **REST API** with rate limiting; prices are always recalculated on the server

![Kitchen queue](docs/kitchen.png)

## Run it

You need Python 3.10 or newer.

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS or Linux
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Open <http://127.0.0.1:8000>. The repository includes a small database of made-up demo data. To restore it, run `python manage.py seed_demo`.

Run the tests with `python manage.py test`.

## Project layout

| Path | Contents |
|---|---|
| `config/` | Django settings and root URLs |
| `restaurant/` | Models, API, pages, demo data and tests |
| `frontend/` | The original static prototype |

## Status

This is a prototype for local use. In debug mode the API trusts local requests without a login, so don't put it online as it is. Receipt and kitchen printing are simulated.

Settings can be changed with `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS` and `DJANGO_CSRF_TRUSTED_ORIGINS`.
