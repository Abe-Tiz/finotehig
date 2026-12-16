# Database seed manager

Run from the `backend` directory after installing the backend dependencies, activating the backend virtual environment, and making sure MongoDB is reachable and `MONGO_URI` is configured:

```sh
source venv/bin/activate
python -m migrations.seed_manager
```

If the virtual environment has not been set up yet, create it and install the backend dependencies first:

```sh
python -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
```

This repeatable, ordered command seeds permissions, roles, the primary system administrator, platform settings, case categories, AI defaults, loyalty tiers, and notification templates. Sample CLE courses are optional demo data:

```sh
python -m migrations.seed_manager --include-demo
```

List available seed steps or preview the plan with `--list` and `--dry-run`. Run selected steps with `--only seed_admin`; required permission and role steps are added automatically. `python -m migrations.seed_all` remains as a backwards-compatible alias.

The first run creates `admin@gmail.com` with password `admin@123` unless `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`, and `SEED_ADMIN_PHONE` override those defaults. Change the password immediately after first sign-in. Re-running the seed does not reset an existing password; set `SEED_ADMIN_RESET_PASSWORD=true` only when an intentional reset is needed.

The seeded account is marked as the primary system administrator, receives the system `admin` role, and is protected from deletion, suspension, deactivation, automatic lockout suspension, and admin-role removal through application services. A unique partial database index permits only one primary system admin.
