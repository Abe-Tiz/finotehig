# cPanel cron mode

Use this only when cPanel cannot keep a Celery worker/Beat process running.
The cron runner invokes the existing periodic task functions directly and
does not need a Redis broker. MongoDB must still be reachable.

## cPanel application environment

Set `CPANEL_CRON_MODE=1` in the Python application's environment. The cron
runner sets this flag for its own process; Passenger also needs the flag so
the two on-demand loyalty recalculations run synchronously instead of being
queued. This disables Celery Beat's schedule to prevent duplicate runs.
These recalculations add work to the request or cron process that triggers
them. Do not also run a Celery worker or Beat while this mode is enabled.

## Cron entries

In cPanel » Advanced » Cron Jobs, add these entries. Replace the account,
application root, and virtualenv paths with the values shown by your cPanel
Python application. Redirect output to a private log file if you want to keep
job logs.

```cron
* * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py scheduled-toggle
* * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py loyalty-sync
* * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py event-status
* * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py notifications
*/5 * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py payment-poller
*/15 * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py appointment-reminders
10 * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py wallet-reconciliation
20 * * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py rating-aggregates
15 0 * * * cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py loyalty-tiers
30 2 * * 0 cd /home/CPANEL_USERNAME/catchy-backend && /home/CPANEL_USERNAME/virtualenv/catchy-backend/3.12/bin/python scripts/run_cpanel_job.py audit-archive
```

cPanel's cron form may ask for minute/hour/day fields separately; enter the
five schedule fields shown before each command. The host's timezone controls
the daily and weekly run times. Standard cron runs no more frequently than
once per minute, so queued notifications now run once per minute rather than
Beat's 30-second interval. The audit task is scheduled weekly, matching its
description (the existing Beat entry incorrectly ran it hourly).

Run each command once manually from Terminal before adding all schedules. A
non-zero exit code indicates a failed job; inspect the backend logs for the
exception. Each job has a lock so overlapping invocations of that same job
are skipped.
